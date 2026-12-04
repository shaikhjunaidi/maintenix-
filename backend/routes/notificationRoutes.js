const express = require('express');
const notificationController = require('../controllers/notificationController');
const { requireAuth } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');
const { idParamValidator } = require('../validators/appValidators');

const router = express.Router();

router.use(requireAuth);

router.get('/', notificationController.listNotifications);
router.patch('/read-all', notificationController.markAllAsRead);
router.patch('/:id/read', idParamValidator, validateRequest, notificationController.markAsRead);

module.exports = router;
