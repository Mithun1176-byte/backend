const mongoose = require('mongoose');

const courseSchema = new mongoose.Schema({
  courseCode: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  offeringDepartment: { type: String, required: true },
  maxIntake: { type: Number, default: 60 },
  minThreshold: { type: Number, default: 15 },
  prerequisites: [{ type: String }], // Array of required subject codes e.g., ['Operating Systems']
  isActive: { type: Boolean, default: true },
  isCancelled: { type: Boolean, default: false },
  
  // Tracks which teachers teach this course (For Step 2 Dropdowns)
  facultyPool: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  
  // Controls the 1-week resubmission form window
  isAddDropOpen: { type: Boolean, default: false },
  
  // Seat & Department Occupancy Tracking
  enrolledCount: { type: Number, default: 0 },
  deptOccupancy: {
    CSE: { type: Number, default: 0 },
    ECE: { type: Number, default: 0 },
    EEE: { type: Number, default: 0 },
    Mechanical: { type: Number, default: 0 },
    Biotechnology: { type: Number, default: 0 },
    Civil: { type: Number, default: 0 }
  }
}, { timestamps: true });

module.exports = mongoose.model('Course', courseSchema);