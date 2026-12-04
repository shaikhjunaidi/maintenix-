const express = require('express');
const maintenanceController = require('../controllers/maintenanceController');
const { requireAuth } = require('../middleware/auth');
const { uploadImage, validateUploadedImage } = require('../middleware/upload');
const validateRequest = require('../middleware/validate');
const {
  idParamValidator,
  createRequestValidator,
  statusUpdateValidator,
  commentValidator,
} = require('../validators/appValidators');

const router = express.Router();

router.use(requireAuth);

router.get('/', maintenanceController.listRequests);
router.post(
  '/',
  uploadImage.single('attachment'),
  validateUploadedImage,
  createRequestValidator,
  validateRequest,
  maintenanceController.createRequest
);
router.get('/:id', idParamValidator, validateRequest, maintenanceController.getRequestDetails);
router.patch(
  '/:id/status',
  uploadImage.single('photo'),
  validateUploadedImage,
  statusUpdateValidator,
  validateRequest,
  maintenanceController.updateRequestStatus
);
router.post(
  '/:id/comments',
  uploadImage.single('photo'),
  validateUploadedImage,
  commentValidator,
  validateRequest,
  maintenanceController.addComment
);

module.exports = router;
