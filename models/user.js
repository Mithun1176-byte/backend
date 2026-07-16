const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  phone: { type: String, required: true },
  role: { type: String, enum: ['STUDENT', 'FACULTY', 'ADMIN'], required: true },
  department: { type: String, enum: ['CSE', 'ECE', 'EEE', 'Mechanical', 'Biotechnology', 'Civil'], required: true },
  
  // Student Specific Fields
  cgpa: { type: Number, default: 0.0 }, // Hidden from peers; used only by the allocation engine & admins
  completedCourses: [{ type: String }], // Subject codes e.g., ['CS201', 'MA101'] for prerequisite checks
  isRegistered: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);