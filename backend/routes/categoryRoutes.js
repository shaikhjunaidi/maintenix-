const express = require('express');
const categoryController = require('../controllers/categoryController');
const { requireAuth, requireRole } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');
const { categoryValidator, idParamValidator } = require('../validators/appValidators');

const router = express.Router();

router.use(requireAuth);

router.get('/maintenance', categoryController.listMaintenanceCategories);
router.post('/maintenance', requireRole('admin'), categoryValidator, validateRequest, categoryController.createMaintenanceCategory);
router.put(
  '/maintenance/:id',
  requireRole('admin'),
  idParamValidator,
  categoryValidator,
  validateRequest,
  categoryController.updateMaintenanceCategory
);
router.delete('/maintenance/:id', requireRole('admin'), idParamValidator, validateRequest, categoryController.deleteMaintenanceCategory);

router.get('/assets', categoryController.listAssetCategories);
router.post('/assets', requireRole('admin'), categoryValidator, validateRequest, categoryController.createAssetCategory);
router.put(
  '/assets/:id',
  requireRole('admin'),
  idParamValidator,
  categoryValidator,
  validateRequest,
  categoryController.updateAssetCategory
);
router.delete('/assets/:id', requireRole('admin'), idParamValidator, validateRequest, categoryController.deleteAssetCategory);

module.exports = router;
