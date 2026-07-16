const Course = require('../models/Course');
const Registration = require('../models/Registration');
const User = require('../models/User');
const Section = require('../models/Section');
const { runCGPAAllocation } = require('../services/allocationEngine');
const { sendNotification } = require('../services/notificationService');

// ==========================================
// --- STUDENT ENDPOINTS ---
// ==========================================

// Step 2 Query: Get only the faculty members assigned to the selected course
exports.getCourseFaculty = async (req, res) => {
  try {
    const { courseId } = req.params;
    const course = await Course.findById(courseId).populate('facultyPool', 'name email department');
    
    if (!course) return res.status(404).json({ error: 'Course not found.' });
    
    res.json({
      courseCode: course.courseCode,
      title: course.title,
      availableFaculty: course.facultyPool
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Initial Registration: Step 1 (Course Select) -> Step 2 (Faculty Preferences)
exports.registerElective = async (req, res) => {
  try {
    const { studentId, courseId, pref1FacultyId, pref2FacultyId, pref3FacultyId } = req.body;

    if (!pref1FacultyId || !pref2FacultyId || !pref3FacultyId) {
      return res.status(400).json({ error: 'All 3 faculty preferences are strictly mandatory.' });
    }

    const student = await User.findById(studentId);
    const course = await Course.findById(courseId);

    if (!course || !course.isActive) return res.status(404).json({ error: 'Course is not active or available.' });
    if (course.enrolledCount >= course.maxIntake) return res.status(400).json({ error: 'Course intake capacity reached.' });

    // Prerequisite verification
    const missingPrereqs = course.prerequisites.filter(prereq => !student.completedCourses.includes(prereq));
    if (missingPrereqs.length > 0) {
      return res.status(400).json({ error: `Prerequisites not satisfied. Missing: ${missingPrereqs.join(', ')}` });
    }

    const reg = await Registration.create({
      studentId, courseId, pref1FacultyId, pref2FacultyId, pref3FacultyId
    });

    course.enrolledCount += 1;
    course.deptOccupancy[student.department] = (course.deptOccupancy[student.department] || 0) + 1;
    await course.save();

    student.isRegistered = true;
    await student.save();

    await sendNotification(student.email, student.phone, 'Registration Confirmed', `You registered for ${course.title}.`);

    res.status(201).json({ message: 'Elective registration successful!', registration: reg });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// 1-Week Resubmission Window: Students change courses or teacher preferences
exports.resubmitRegistrationForm = async (req, res) => {
  try {
    const { studentId, newCourseId, pref1FacultyId, pref2FacultyId, pref3FacultyId } = req.body;

    if (!pref1FacultyId || !pref2FacultyId || !pref3FacultyId) {
      return res.status(400).json({ error: 'All 3 faculty preferences are strictly mandatory for resubmission.' });
    }

    const currentReg = await Registration.findOne({ studentId });
    if (!currentReg) return res.status(404).json({ error: 'No original registration found. Complete initial registration first.' });

    const student = await User.findById(studentId);
    const newCourse = await Course.findById(newCourseId);
    const oldCourse = await Course.findById(currentReg.courseId);

    // Verify 1-Week Window is open
    if (!newCourse.isAddDropOpen) {
      return res.status(403).json({ error: 'The 1-week resubmission window is currently closed.' });
    }

    // Validate Attendance Rule (Must have attended >= 2 sessions if changing courses)
    if (currentReg.courseId.toString() !== newCourseId.toString()) {
      if (currentReg.attendanceCount < 2) {
        return res.status(400).json({ 
          error: `Attendance criteria failed. You have attended ${currentReg.attendanceCount} sessions of your current course. Minimum 2 required to change electives.` 
        });
      }

      if (newCourse.enrolledCount >= newCourse.maxIntake) {
        return res.status(400).json({ error: 'Target course has zero vacant seats remaining.' });
      }

      const missingPrereqs = newCourse.prerequisites.filter(prereq => !student.completedCourses.includes(prereq));
      if (missingPrereqs.length > 0) {
        return res.status(400).json({ error: `Prerequisites not met for new course. Missing: ${missingPrereqs.join(', ')}` });
      }

      // Adjust seat counts between old and new course
      oldCourse.enrolledCount = Math.max(0, oldCourse.enrolledCount - 1);
      oldCourse.deptOccupancy[student.department] = Math.max(0, oldCourse.deptOccupancy[student.department] - 1);
      await oldCourse.save();

      newCourse.enrolledCount += 1;
      newCourse.deptOccupancy[student.department] = (newCourse.deptOccupancy[student.department] || 0) + 1;
      await newCourse.save();
    }

    // Update Registration Document
    currentReg.courseId = newCourseId;
    currentReg.pref1FacultyId = pref1FacultyId;
    currentReg.pref2FacultyId = pref2FacultyId;
    currentReg.pref3FacultyId = pref3FacultyId;
    currentReg.status = 'RESUBMITTED';
    currentReg.submissionVersion += 1;
    currentReg.lastResubmittedAt = new Date();
    currentReg.sectionId = null; 
    currentReg.allocatedFacultyId = null;
    
    await currentReg.save();

    await sendNotification(
      student.email, 
      student.phone, 
      'Elective Form Resubmission Confirmed', 
      `Form updated (Version ${currentReg.submissionVersion}). New Course: ${newCourse.title}. Preferences updated.`
    );

    res.json({ message: 'Form resubmitted successfully!', registration: currentReg });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// ==========================================
// --- ADMIN ENDPOINTS ---
// ==========================================

// Admin Req 1: Count of students registered for each course
exports.getCourseCounts = async (req, res) => {
  const courses = await Course.find({}, 'courseCode title enrolledCount maxIntake minThreshold isAddDropOpen');
  res.json(courses);
};

// Admin Req 2 & 3: Unregistered students count & list (Section/Dept wise)
exports.getUnregisteredStudents = async (req, res) => {
  const unregistered = await User.find({ role: 'STUDENT', isRegistered: false }, 'name email phone department');
  
  const deptWise = unregistered.reduce((acc, student) => {
    acc[student.department] = acc[student.department] || [];
    acc[student.department].push(student);
    return acc;
  }, {});

  res.json({ totalUnregistered: unregistered.length, list: unregistered, departmentWise: deptWise });
};

// Admin Req 4: Add new elective course with faculty pool
exports.addCourse = async (req, res) => {
  try {
    const course = await Course.create(req.body);
    res.status(201).json({ message: 'Course created successfully', course });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// Admin Req 5 & Feature 9: Check cancellations & notify via Email + SMS
exports.checkCancellations = async (req, res) => {
  const courses = await Course.find({ isActive: true });
  let cancelledCount = 0;

  for (let course of courses) {
    if (course.enrolledCount < course.minThreshold) {
      course.isActive = false;
      course.isCancelled = true;
      await course.save();
      cancelledCount++;

      const affectedRegs = await Registration.find({ courseId: course._id }).populate('studentId');
      for (let reg of affectedRegs) {
        reg.status = 'CANCELLED';
        await reg.save();
        
        await sendNotification(
          reg.studentId.email,
          reg.studentId.phone,
          'Elective Course Cancelled',
          `Your elective (${course.title}) was cancelled due to low enrollment (< ${course.minThreshold}). Re-registration is now open.`
        );
      }
    }
  }
  res.json({ message: `Checked all courses. Cancelled ${cancelledCount} electives below minimum threshold.` });
};

// Admin Req 8: Run CGPA Allocation
exports.triggerAllocation = async (req, res) => {
  try {
    const { courseId } = req.body;
    const result = await runCGPAAllocation(courseId);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Toggle 1-Week Add/Drop Resubmission Window Globally
exports.toggleAddDropWindow = async (req, res) => {
  try {
    const { isOpen } = req.body; // boolean
    await Course.updateMany({}, { isAddDropOpen: isOpen });
    
    const statusText = isOpen ? 'OPENED' : 'CLOSED';
    res.json({ message: `The 1-week form resubmission window is now globally ${statusText}.` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// ==========================================
// --- FACULTY ENDPOINTS ---
// ==========================================

// Faculty: View count and list of students registered for their section
exports.getFacultyStudents = async (req, res) => {
  const { facultyId } = req.params;
  const sections = await Section.find({ facultyId }).populate('students', 'name email department');
  
  const totalStudents = sections.reduce((sum, sec) => sum + sec.currentStrength, 0);
  res.json({ facultyId, totalStudentsAssigned: totalStudents, sections });
};

// ==========================================
// --- AI AGENTS WEBHOOK ---
// ==========================================
exports.getAIContext = async (req, res) => {
  const courses = await Course.find({ isActive: true });
  const aiData = courses.map(c => ({
    code: c.courseCode,
    title: c.title,
    enrolled: c.enrolledCount,
    capacity: c.maxIntake,
    vacant: c.maxIntake - c.enrolledCount,
    status: c.enrolledCount < c.minThreshold ? 'AT_RISK_OF_CANCELLATION' : 'HEALTHY'
  }));
  res.json({ timestamp: new Date(), aiContext: aiData });
};
// Admin Req 7 / Setup: Create Users (Students, Faculty, Admin)
exports.createUser = async (req, res) => {
  try {
    const user = await User.create(req.body);
    res.status(201).json({ message: `${user.role} created successfully!`, user });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};