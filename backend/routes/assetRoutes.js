const express = require('express');
const assetController = require('../controllers/assetController');
const { requireAuth, requireRole } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');
const { assetValidator, idParamValidator } = require('../validators/appValidators');

const router = express.Router();

router.use(requireAuth);

router.get('/', assetController.listAssets);
router.get('/:id', idParamValidator, validateRequest, assetController.getAssetById);
router.post('/', requireRole('admin'), assetValidator, validateRequest, assetController.createAsset);
router.put(
  '/:id',
  requireRole('admin'),
  idParamValidator,
  assetValidator,
  validateRequest,
  assetController.updateAsset
);
router.delete('/:id', requireRole('admin'), idParamValidator, validateRequest, assetController.deleteAsset);

module.exports = router;
