const express = require('express');
const facilityController = require('../controllers/facilityController');
const { requireAuth, requireRole } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');
const { facilityValidator, idParamValidator } = require('../validators/appValidators');

const router = express.Router();

router.use(requireAuth);

router.get('/', facilityController.listFacilities);
router.get('/:id', idParamValidator, validateRequest, facilityController.getFacilityById);
router.post('/', requireRole('admin'), facilityValidator, validateRequest, facilityController.createFacility);
router.put(
  '/:id',
  requireRole('admin'),
  idParamValidator,
  facilityValidator,
  validateRequest,
  facilityController.updateFacility
);
router.delete('/:id', requireRole('admin'), idParamValidator, validateRequest, facilityController.deleteFacility);

module.exports = router;
