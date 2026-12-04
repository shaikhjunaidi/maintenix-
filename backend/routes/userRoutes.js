const express = require('express');
const userController = require('../controllers/userController');
const { requireAuth, requireRole } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');
const {
  idParamValidator,
  createUserValidator,
  updateUserValidator,
  userStatusValidator,
} = require('../validators/appValidators');

const router = express.Router();

router.use(requireAuth, requireRole('admin'));

router.get('/', userController.listUsers);
router.get('/staff', userController.listActiveStaff);
router.get('/:id', idParamValidator, validateRequest, userController.getUserById);
router.post('/', createUserValidator, validateRequest, userController.createUser);
router.put('/:id', updateUserValidator, validateRequest, userController.updateUser);
router.patch('/:id/status', userStatusValidator, validateRequest, userController.toggleUserStatus);

module.exports = router;
