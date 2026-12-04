const fs = require('fs');
const path = require('path');
const config = require('../config/env');
const { query } = require('../config/database');
const AppError = require('../utils/AppError');

async function getUploadedFile(req, res, next) {
  try {
    const safeName = path.basename(req.params.filename || '');
    if (!safeName || safeName !== req.params.filename) {
      return next(new AppError('Invalid file name.', 400));
    }

    const fullPath = path.join(config.upload.dir, safeName);
    if (!fs.existsSync(fullPath)) {
      return next(new AppError('Uploaded file not found.', 404));
    }

    // Organization logo is readable by any authenticated member of the organization
    const orgLogo = await query(
      'SELECT id FROM organizations WHERE id = ? AND logo_path = ? LIMIT 1',
      [req.user.organizationId, safeName]
    );
    if (orgLogo.length) {
      return res.sendFile(fullPath);
    }

    if (req.user.role === 'admin') {
      return res.sendFile(fullPath);
    }

    // Check if the file belongs to a maintenance request or update accessible by this employee/staff
    const requestLinks = await query(
      `SELECT mr.id, mr.requester_id
       FROM maintenance_requests mr
       LEFT JOIN maintenance_updates mu ON mu.request_id = mr.id
       WHERE mr.organization_id = ?
         AND (mr.attachment_path = ? OR mu.photo_path = ?)
       LIMIT 1`,
      [req.user.organizationId, safeName, safeName]
    );

    if (!requestLinks.length) {
      return next(new AppError('You are not authorized to access this file.', 403));
    }

    const record = requestLinks[0];
    if (req.user.role === 'employee' && record.requester_id === req.user.id) {
      return res.sendFile(fullPath);
    }

    if (req.user.role === 'staff') {
      const assigned = await query(
        'SELECT id FROM maintenance_assignments WHERE request_id = ? AND staff_id = ? LIMIT 1',
        [record.id, req.user.id]
      );
      if (assigned.length) {
        return res.sendFile(fullPath);
      }
    }

    return next(new AppError('You are not authorized to access this file.', 403));
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getUploadedFile,
};
