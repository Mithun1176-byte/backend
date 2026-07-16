const Registration = require('../models/Registration');
const Section = require('../models/Section');

async function runCGPAAllocation(courseId) {
  try {
    // 1. Fetch registrations populated with student details, ordered by CGPA descending
    const registrations = await Registration.find({ 
      courseId, 
      status: { $in: ['REGISTERED', 'RESUBMITTED'] } 
    })
      .populate('studentId')
      .sort({ 'studentId.cgpa': -1 });

    const totalStudents = registrations.length;
    if (totalStudents === 0) return { status: 'No students registered for this elective' };

    // 2. Determine number of sections needed (Targeting 65-75 size, average 70)
    const numSections = Math.max(1, Math.ceil(totalStudents / 70));
    const baseSize = Math.floor(totalStudents / numSections);
    const remainder = totalStudents % numSections;

    // 3. Create Sections in the database
    const sections = [];
    for (let i = 0; i < numSections; i++) {
      const section = await Section.create({
        sectionName: `Section ${String.fromCharCode(65 + i)}`, // Creates Section A, Section B, etc.
        courseId,
        currentStrength: 0,
        students: []
      });
      sections.push(section);
    }

    // 4. Allocate students based on CGPA merit and preferences
    const capacityTracker = sections.map((sec, idx) => ({
      id: sec._id,
      maxCapacity: baseSize + (idx < remainder ? 1 : 0),
      current: 0,
      assignedFaculty: null
    }));

    for (let reg of registrations) {
      // Check Preference 1, then Preference 2, then Preference 3
      const prefs = [reg.pref1FacultyId, reg.pref2FacultyId, reg.pref3FacultyId];
      let assigned = false;

      for (let prefFacultyId of prefs) {
        // Try to find a section already taught by this preferred faculty that isn't full
        let targetSec = capacityTracker.find(
          s => s.assignedFaculty?.toString() === prefFacultyId.toString() && s.current < s.maxCapacity
        );
        
        // If the preferred faculty hasn't been assigned to a section yet, assign them to the first empty one!
        if (!targetSec) {
          targetSec = capacityTracker.find(s => s.assignedFaculty === null && s.current < s.maxCapacity);
          if (targetSec) {
            targetSec.assignedFaculty = prefFacultyId;
            await Section.findByIdAndUpdate(targetSec.id, { facultyId: prefFacultyId });
          }
        }

        // If we found a valid section, enroll the student
        if (targetSec) {
          reg.sectionId = targetSec.id;
          reg.allocatedFacultyId = prefFacultyId;
          reg.status = 'ALLOCATED';
          await reg.save();
          
          targetSec.current += 1;
          await Section.findByIdAndUpdate(targetSec.id, { 
            $push: { students: reg.studentId._id }, 
            $inc: { currentStrength: 1 } 
          });
          assigned = true;
          break;
        }
      }

      // Fallback: If all 3 preferred faculty sections are completely full, assign to the first available section
      if (!assigned) {
        const availableSec = capacityTracker.find(s => s.current < s.maxCapacity);
        if (availableSec) {
          reg.sectionId = availableSec.id;
          reg.status = 'ALLOCATED';
          await reg.save();
          availableSec.current += 1;
          await Section.findByIdAndUpdate(availableSec.id, { 
            $push: { students: reg.studentId._id }, 
            $inc: { currentStrength: 1 } 
          });
        }
      }
    }

    return { success: true, sectionsCreated: numSections, studentsAllocated: totalStudents };
  } catch (error) {
    throw new Error(`Allocation Error: ${error.message}`);
  }
}

module.exports = { runCGPAAllocation };