const express = require('express');
const reportController = require('../controllers/reportController');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

router.get('/dashboard', reportController.getDashboardStats);
router.get('/maintenance', requireRole('admin'), reportController.getMaintenanceReport);
router.get('/assets', requireRole('admin'), reportController.getAssetsAndFacilitiesReport);
router.get('/staff', requireRole('admin'), reportController.getStaffReport);
router.get('/preventive', requireRole('admin'), reportController.getPreventiveReport);
router.get('/activity-logs', requireRole('admin'), reportController.listActivityLogs);

module.exports = router;
