const express = require('express');
const assignmentController = require('../controllers/assignmentController');
const { requireAuth, requireRole } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');
const { assignmentValidator, idParamValidator } = require('../validators/appValidators');

const router = express.Router();

router.use(requireAuth);

router.get('/', requireRole('admin', 'staff'), assignmentController.listAssignments);
router.post('/', requireRole('admin'), assignmentValidator, validateRequest, assignmentController.assignTask);
router.put('/:id', requireRole('admin'), idParamValidator, validateRequest, assignmentController.updateAssignment);
router.patch('/:id/accept', requireRole('staff'), idParamValidator, validateRequest, assignmentController.acceptAssignedTask);

module.exports = router;
