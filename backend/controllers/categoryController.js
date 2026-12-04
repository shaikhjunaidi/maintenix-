const { query } = require('../config/database');
const AppError = require('../utils/AppError');
const { sendSuccess } = require('../utils/helpers');
const { logActivity } = require('../services/auditService');

async function listMaintenanceCategories(req, res, next) {
  try {
    const includeInactive = req.query.includeInactive === 'true' && req.user.role === 'admin';
    const sql = `
      SELECT mc.*,
             (SELECT COUNT(*) FROM maintenance_requests mr WHERE mr.category_id = mc.id) AS request_count
      FROM maintenance_categories mc
      WHERE mc.organization_id = ? ${includeInactive ? '' : 'AND mc.is_active = 1'}
      ORDER BY mc.name ASC
    `;
    const rows = await query(sql, [req.user.organizationId]);
    return sendSuccess(res, rows);
  } catch (err) {
    return next(err);
  }
}

async function createMaintenanceCategory(req, res, next) {
  try {
    const { name, description, defaultPriority } = req.body;
    const result = await query(
      `INSERT INTO maintenance_categories (organization_id, name, description, default_priority)
       VALUES (?, ?, ?, ?)`,
      [req.user.organizationId, name, description || null, defaultPriority || 'Medium']
    );

    await logActivity({
      userId: req.user.id,
      action: 'CREATE_MAINTENANCE_CATEGORY',
      module: 'categories',
      recordId: result.insertId,
      details: `Created maintenance category: ${name}`,
      req,
    });

    const rows = await query('SELECT * FROM maintenance_categories WHERE id = ?', [result.insertId]);
    return sendSuccess(res, rows[0], 'Maintenance category created.', 201);
  } catch (err) {
    return next(err);
  }
}

async function updateMaintenanceCategory(req, res, next) {
  try {
    const { id } = req.params;
    const { name, description, defaultPriority, isActive } = req.body;

    const existing = await query(
      'SELECT id FROM maintenance_categories WHERE id = ? AND organization_id = ?',
      [id, req.user.organizationId]
    );
    if (!existing.length) {
      return next(new AppError('Maintenance category not found.', 404));
    }

    await query(
      `UPDATE maintenance_categories
       SET name = ?, description = ?, default_priority = ?, is_active = ?
       WHERE id = ? AND organization_id = ?`,
      [
        name,
        description || null,
        defaultPriority || 'Medium',
        isActive === undefined ? 1 : isActive ? 1 : 0,
        id,
        req.user.organizationId,
      ]
    );

    await logActivity({
      userId: req.user.id,
      action: 'UPDATE_MAINTENANCE_CATEGORY',
      module: 'categories',
      recordId: id,
      details: `Updated maintenance category: ${name}`,
      req,
    });

    const rows = await query('SELECT * FROM maintenance_categories WHERE id = ?', [id]);
    return sendSuccess(res, rows[0], 'Maintenance category updated.');
  } catch (err) {
    return next(err);
  }
}

async function deleteMaintenanceCategory(req, res, next) {
  try {
    const { id } = req.params;
    const usage = await query(
      'SELECT COUNT(*) AS cnt FROM maintenance_requests WHERE category_id = ?',
      [id]
    );
    if (usage[0].cnt > 0) {
      await query(
        'UPDATE maintenance_categories SET is_active = 0 WHERE id = ? AND organization_id = ?',
        [id, req.user.organizationId]
      );
      return sendSuccess(
        res,
        null,
        'Category has historical requests and was deactivated instead of deleted.'
      );
    }

    const result = await query(
      'DELETE FROM maintenance_categories WHERE id = ? AND organization_id = ?',
      [id, req.user.organizationId]
    );
    if (!result.affectedRows) {
      return next(new AppError('Maintenance category not found.', 404));
    }

    await logActivity({
      userId: req.user.id,
      action: 'DELETE_MAINTENANCE_CATEGORY',
      module: 'categories',
      recordId: id,
      details: `Deleted maintenance category #${id}`,
      req,
    });

    return sendSuccess(res, null, 'Maintenance category deleted.');
  } catch (err) {
    return next(err);
  }
}

async function listAssetCategories(req, res, next) {
  try {
    const includeInactive = req.query.includeInactive === 'true' && req.user.role === 'admin';
    const rows = await query(
      `SELECT ac.*, (SELECT COUNT(*) FROM assets a WHERE a.category_id = ac.id) AS asset_count
       FROM asset_categories ac
       WHERE ac.organization_id = ? ${includeInactive ? '' : 'AND ac.is_active = 1'}
       ORDER BY ac.name ASC`,
      [req.user.organizationId]
    );
    return sendSuccess(res, rows);
  } catch (err) {
    return next(err);
  }
}

async function createAssetCategory(req, res, next) {
  try {
    const { name, description } = req.body;
    const result = await query(
      'INSERT INTO asset_categories (organization_id, name, description) VALUES (?, ?, ?)',
      [req.user.organizationId, name, description || null]
    );

    await logActivity({
      userId: req.user.id,
      action: 'CREATE_ASSET_CATEGORY',
      module: 'categories',
      recordId: result.insertId,
      details: `Created asset category: ${name}`,
      req,
    });

    const rows = await query('SELECT * FROM asset_categories WHERE id = ?', [result.insertId]);
    return sendSuccess(res, rows[0], 'Asset category created.', 201);
  } catch (err) {
    return next(err);
  }
}

async function updateAssetCategory(req, res, next) {
  try {
    const { id } = req.params;
    const { name, description, isActive } = req.body;

    const result = await query(
      `UPDATE asset_categories
       SET name = ?, description = ?, is_active = ?
       WHERE id = ? AND organization_id = ?`,
      [name, description || null, isActive === undefined ? 1 : isActive ? 1 : 0, id, req.user.organizationId]
    );
    if (!result.affectedRows) {
      return next(new AppError('Asset category not found.', 404));
    }

    const rows = await query('SELECT * FROM asset_categories WHERE id = ?', [id]);
    return sendSuccess(res, rows[0], 'Asset category updated.');
  } catch (err) {
    return next(err);
  }
}

async function deleteAssetCategory(req, res, next) {
  try {
    const { id } = req.params;
    const usage = await query('SELECT COUNT(*) AS cnt FROM assets WHERE category_id = ?', [id]);
    if (usage[0].cnt > 0) {
      await query(
        'UPDATE asset_categories SET is_active = 0 WHERE id = ? AND organization_id = ?',
        [id, req.user.organizationId]
      );
      return sendSuccess(res, null, 'Category is linked to assets and was deactivated instead.');
    }

    const result = await query(
      'DELETE FROM asset_categories WHERE id = ? AND organization_id = ?',
      [id, req.user.organizationId]
    );
    if (!result.affectedRows) {
      return next(new AppError('Asset category not found.', 404));
    }
    return sendSuccess(res, null, 'Asset category deleted.');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listMaintenanceCategories,
  createMaintenanceCategory,
  updateMaintenanceCategory,
  deleteMaintenanceCategory,
  listAssetCategories,
  createAssetCategory,
  updateAssetCategory,
  deleteAssetCategory,
};
