const express = require('express');
const orgController = require('../controllers/organizationController');
const { requireAuth, requireRole } = require('../middleware/auth');
const { uploadImage, validateUploadedImage } = require('../middleware/upload');
const validateRequest = require('../middleware/validate');
const { organizationValidator } = require('../validators/appValidators');

const router = express.Router();

router.use(requireAuth);

router.get('/', orgController.getOrganization);
router.put(
  '/',
  requireRole('admin'),
  uploadImage.single('logo'),
  validateUploadedImage,
  organizationValidator,
  validateRequest,
  orgController.updateOrganization
);

router.get('/settings', requireRole('admin'), orgController.getSettings);
router.put('/settings', requireRole('admin'), orgController.updateSettings);

module.exports = router;
