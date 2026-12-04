const express = require('express');
const authController = require('../controllers/authController');
const { requireAuth } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');
const validateRequest = require('../middleware/validate');
const {
  loginValidator,
  changePasswordValidator,
  updateProfileValidator,
} = require('../validators/authValidator');

const router = express.Router();

router.post('/login', authLimiter, loginValidator, validateRequest, authController.login);
router.post('/logout', requireAuth, authController.logout);
router.get('/me', requireAuth, authController.getMe);
router.put('/profile', requireAuth, updateProfileValidator, validateRequest, authController.updateProfile);
router.post(
  '/change-password',
  requireAuth,
  changePasswordValidator,
  validateRequest,
  authController.changePassword
);

module.exports = router;
