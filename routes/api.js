const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/mainController');

// --- Student Routes ---
router.get('/courses/:courseId/faculty', ctrl.getCourseFaculty);
router.post('/student/register', ctrl.registerElective);
router.put('/student/resubmit', ctrl.resubmitRegistrationForm);

// --- Admin Routes ---
router.get('/admin/courses', ctrl.getCourseCounts);
router.get('/admin/unregistered', ctrl.getUnregisteredStudents);
router.post('/admin/courses', ctrl.addCourse);
router.post('/admin/users', ctrl.createUser);
router.post('/admin/check-cancellations', ctrl.checkCancellations);
router.post('/admin/allocate', ctrl.triggerAllocation);
router.post('/admin/toggle-add-drop', ctrl.toggleAddDropWindow);

// --- Faculty Routes ---
router.get('/faculty/:facultyId/students', ctrl.getFacultyStudents);

// --- AI Agent Webhook ---
router.get('/ai/context', ctrl.getAIContext);

module.exports = router;