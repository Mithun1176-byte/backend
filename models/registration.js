const mongoose = require('mongoose');

const registrationSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
  sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', default: null },
  
  // All 3 preferences are strictly mandatory
  pref1FacultyId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  pref2FacultyId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  pref3FacultyId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  
  allocatedFacultyId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  status: { type: String, enum: ['REGISTERED', 'ALLOCATED', 'CANCELLED', 'ADD_DROP_PENDING', 'RESUBMITTED'], default: 'REGISTERED' },
  attendanceCount: { type: Number, default: 0 }, // Must be >= 2 to request an elective change
  
  // Tracks how many times the form was submitted/resubmitted during the 1-week window
  submissionVersion: { type: Number, default: 1 },
  lastResubmittedAt: { type: Date, default: null }
}, { timestamps: true });

module.exports = mongoose.model('Registration', registrationSchema);