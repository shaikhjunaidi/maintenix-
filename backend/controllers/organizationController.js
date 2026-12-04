const { query } = require('../config/database');
const AppError = require('../utils/AppError');
const { sendSuccess } = require('../utils/helpers');
const { logActivity } = require('../services/auditService');

async function getOrganization(req, res, next) {
  try {
    const rows = await query('SELECT * FROM organizations WHERE id = ? LIMIT 1', [
      req.user.organizationId,
    ]);
    if (!rows.length) {
      return next(new AppError('Organization profile not found.', 404));
    }
    return sendSuccess(res, rows[0]);
  } catch (err) {
    return next(err);
  }
}

async function updateOrganization(req, res, next) {
  try {
    const { name, type, address, city, state, postalCode, country, phone, email, website } = req.body;
    const logoPath = req.file ? req.file.filename : undefined;

    const existing = await query('SELECT logo_path FROM organizations WHERE id = ? LIMIT 1', [
      req.user.organizationId,
    ]);
    if (!existing.length) {
      return next(new AppError('Organization not found.', 404));
    }

    await query(
      `UPDATE organizations
       SET name = ?, type = ?, address = ?, city = ?, state = ?, postal_code = ?,
           country = ?, phone = ?, email = ?, website = ?, logo_path = ?
       WHERE id = ?`,
      [
        name,
        type,
        address || null,
        city || null,
        state || null,
        postalCode || null,
        country || null,
        phone || null,
        email || null,
        website || null,
        logoPath !== undefined ? logoPath : existing[0].logo_path,
        req.user.organizationId,
      ]
    );

    await logActivity({
      userId: req.user.id,
      action: 'UPDATE_ORGANIZATION',
      module: 'organization',
      recordId: req.user.organizationId,
      details: `Updated organization profile (${name})`,
      req,
    });

    const updated = await query('SELECT * FROM organizations WHERE id = ? LIMIT 1', [
      req.user.organizationId,
    ]);
    return sendSuccess(res, updated[0], 'Organization details updated successfully.');
  } catch (err) {
    return next(err);
  }
}

async function getSettings(req, res, next) {
  try {
    const rows = await query(
      'SELECT id, setting_key, setting_value, setting_group, description, updated_at FROM system_settings WHERE organization_id = ? ORDER BY setting_group, setting_key',
      [req.user.organizationId]
    );
    return sendSuccess(res, rows);
  } catch (err) {
    return next(err);
  }
}

async function updateSettings(req, res, next) {
  try {
    const { settings } = req.body;
    if (!Array.isArray(settings) || !settings.length) {
      return next(new AppError('Settings array is required.', 400));
    }

    for (const item of settings) {
      if (!item.settingKey) continue;
      await query(
        `INSERT INTO system_settings (organization_id, setting_key, setting_value, setting_group, description)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
        [
          req.user.organizationId,
          String(item.settingKey).slice(0, 80),
          item.settingValue !== undefined && item.settingValue !== null ? String(item.settingValue) : '',
          String(item.settingGroup || 'general').slice(0, 50),
          item.description ? String(item.description).slice(0, 255) : null,
        ]
      );
    }

    await logActivity({
      userId: req.user.id,
      action: 'UPDATE_SETTINGS',
      module: 'settings',
      recordId: req.user.organizationId,
      details: `Updated ${settings.length} system setting(s)`,
      req,
    });

    const rows = await query(
      'SELECT id, setting_key, setting_value, setting_group, description, updated_at FROM system_settings WHERE organization_id = ? ORDER BY setting_group, setting_key',
      [req.user.organizationId]
    );
    return sendSuccess(res, rows, 'Settings saved successfully.');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getOrganization,
  updateOrganization,
  getSettings,
  updateSettings,
};
