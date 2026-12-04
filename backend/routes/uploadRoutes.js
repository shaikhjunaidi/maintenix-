const express = require('express');
const uploadController = require('../controllers/uploadController');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/:filename', requireAuth, uploadController.getUploadedFile);

module.exports = router;
