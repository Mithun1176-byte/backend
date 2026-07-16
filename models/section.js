const mongoose = require('mongoose');

const sectionSchema = new mongoose.Schema({
  sectionName: { type: String, required: true }, // e.g., "Section A", "Section B"
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
  facultyId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  students: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  currentStrength: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Section', sectionSchema);