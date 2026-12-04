const express = require('express');
const preventiveController = require('../controllers/preventiveController');
const { requireAuth, requireRole } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');
const { preventiveValidator, idParamValidator } = require('../validators/appValidators');

const router = express.Router();

router.use(requireAuth, requireRole('admin', 'staff'));

router.get('/', preventiveController.listPreventiveSchedules);
router.post('/', requireRole('admin'), preventiveValidator, validateRequest, preventiveController.createPreventiveSchedule);
router.put(
  '/:id',
  requireRole('admin'),
  idParamValidator,
  preventiveValidator,
  validateRequest,
  preventiveController.updatePreventiveSchedule
);
router.post('/:id/complete', idParamValidator, validateRequest, preventiveController.completePreventiveCycle);
router.delete('/:id', requireRole('admin'), idParamValidator, validateRequest, preventiveController.deletePreventiveSchedule);

module.exports = router;
