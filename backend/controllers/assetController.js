const { query } = require('../config/database');
const AppError = require('../utils/AppError');
const { generateCode, sendSuccess } = require('../utils/helpers');
const { logActivity } = require('../services/auditService');

async function listAssets(req, res, next) {
  try {
    const { search, facilityId, categoryId, status, condition } = req.query;
    const conditions = ['a.organization_id = ?'];
    const params = [req.user.organizationId];

    if (facilityId) {
      conditions.push('a.facility_id = ?');
      params.push(facilityId);
    }
    if (categoryId) {
      conditions.push('a.category_id = ?');
      params.push(categoryId);
    }
    if (status) {
      conditions.push('a.status = ?');
      params.push(status);
    }
    if (condition) {
      conditions.push('a.asset_condition = ?');
      params.push(condition);
    }
    if (search) {
      conditions.push('(a.name LIKE ? OR a.asset_code LIKE ? OR a.brand_model LIKE ? OR a.serial_number LIKE ?)');
      const term = `%${search.trim()}%`;
      params.push(term, term, term, term);
    }

    const rows = await query(
      `SELECT a.*, f.name AS facility_name, f.facility_code, f.building,
              ac.name AS category_name,
              (SELECT COUNT(*) FROM maintenance_requests mr WHERE mr.asset_id = a.id) AS request_count
       FROM assets a
       INNER JOIN facilities f ON f.id = a.facility_id
       INNER JOIN asset_categories ac ON ac.id = a.category_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY a.created_at DESC`,
      params
    );

    return sendSuccess(res, rows);
  } catch (err) {
    return next(err);
  }
}

async function getAssetById(req, res, next) {
  try {
    const { id } = req.params;
    const assets = await query(
      `SELECT a.*, f.name AS facility_name, f.facility_code, f.building, f.floor,
              ac.name AS category_name
       FROM assets a
       INNER JOIN facilities f ON f.id = a.facility_id
       INNER JOIN asset_categories ac ON ac.id = a.category_id
       WHERE a.id = ? AND a.organization_id = ?
       LIMIT 1`,
      [id, req.user.organizationId]
    );
    if (!assets.length) {
      return next(new AppError('Asset not found.', 404));
    }

    const [requests, preventive] = await Promise.all([
      query(
        `SELECT mr.id, mr.request_number, mr.title, mr.priority, mr.status, mr.created_at, mr.resolved_at,
                mc.name AS category_name, u.full_name AS requester_name
         FROM maintenance_requests mr
         INNER JOIN maintenance_categories mc ON mc.id = mr.category_id
         INNER JOIN users u ON u.id = mr.requester_id
         WHERE mr.asset_id = ?
         ORDER BY mr.created_at DESC`,
        [id]
      ),
      query(
        `SELECT pm.id, pm.schedule_code, pm.title, pm.frequency, pm.next_due_date, pm.last_completed_at, pm.status,
                u.full_name AS assigned_staff_name
         FROM preventive_maintenance pm
         LEFT JOIN users u ON u.id = pm.assigned_staff_id
         WHERE pm.asset_id = ?
         ORDER BY pm.next_due_date ASC`,
        [id]
      ),
    ]);

    return sendSuccess(res, {
      asset: assets[0],
      maintenanceHistory: requests,
      preventiveSchedules: preventive,
    });
  } catch (err) {
    return next(err);
  }
}

async function createAsset(req, res, next) {
  try {
    const {
      assetCode,
      name,
      categoryId,
      facilityId,
      brandModel,
      serialNumber,
      description,
      purchaseDate,
      warrantyExpiry,
      purchaseCost,
      assetCondition,
      status,
    } = req.body;

    const code = assetCode ? assetCode.trim().toUpperCase() : generateCode('AST');

    const result = await query(
      `INSERT INTO assets
       (organization_id, facility_id, category_id, asset_code, name, brand_model, serial_number,
        description, purchase_date, warranty_expiry, purchase_cost, asset_condition, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.organizationId,
        facilityId,
        categoryId,
        code,
        name,
        brandModel || null,
        serialNumber || null,
        description || null,
        purchaseDate || null,
        warrantyExpiry || null,
        purchaseCost !== undefined && purchaseCost !== '' && purchaseCost !== null ? Number(purchaseCost) : null,
        assetCondition || 'Good',
        status || 'Active',
      ]
    );

    await logActivity({
      userId: req.user.id,
      action: 'CREATE_ASSET',
      module: 'assets',
      recordId: result.insertId,
      details: `Registered asset ${code}: ${name}`,
      req,
    });

    const created = await query('SELECT * FROM assets WHERE id = ?', [result.insertId]);
    return sendSuccess(res, created[0], 'Asset registered successfully.', 201);
  } catch (err) {
    return next(err);
  }
}

async function updateAsset(req, res, next) {
  try {
    const { id } = req.params;
    const {
      assetCode,
      name,
      categoryId,
      facilityId,
      brandModel,
      serialNumber,
      description,
      purchaseDate,
      warrantyExpiry,
      purchaseCost,
      assetCondition,
      status,
    } = req.body;

    const existing = await query(
      'SELECT id, asset_code FROM assets WHERE id = ? AND organization_id = ? LIMIT 1',
      [id, req.user.organizationId]
    );
    if (!existing.length) {
      return next(new AppError('Asset not found.', 404));
    }

    await query(
      `UPDATE assets
       SET facility_id = ?, category_id = ?, asset_code = ?, name = ?, brand_model = ?,
           serial_number = ?, description = ?, purchase_date = ?, warranty_expiry = ?,
           purchase_cost = ?, asset_condition = ?, status = ?
       WHERE id = ? AND organization_id = ?`,
      [
        facilityId,
        categoryId,
        assetCode ? assetCode.trim().toUpperCase() : existing[0].asset_code,
        name,
        brandModel || null,
        serialNumber || null,
        description || null,
        purchaseDate || null,
        warrantyExpiry || null,
        purchaseCost !== undefined && purchaseCost !== '' && purchaseCost !== null ? Number(purchaseCost) : null,
        assetCondition || 'Good',
        status || 'Active',
        id,
        req.user.organizationId,
      ]
    );

    await logActivity({
      userId: req.user.id,
      action: 'UPDATE_ASSET',
      module: 'assets',
      recordId: id,
      details: `Updated asset ${name}`,
      req,
    });

    const updated = await query('SELECT * FROM assets WHERE id = ?', [id]);
    return sendSuccess(res, updated[0], 'Asset updated successfully.');
  } catch (err) {
    return next(err);
  }
}

async function deleteAsset(req, res, next) {
  try {
    const { id } = req.params;
    const [reqCount, pmCount] = await Promise.all([
      query('SELECT COUNT(*) AS cnt FROM maintenance_requests WHERE asset_id = ?', [id]),
      query('SELECT COUNT(*) AS cnt FROM preventive_maintenance WHERE asset_id = ?', [id]),
    ]);

    if (reqCount[0].cnt > 0 || pmCount[0].cnt > 0) {
      return next(
        new AppError(
          'Cannot delete asset with maintenance history or preventive schedules. Set status to Retired instead.',
          409
        )
      );
    }

    const result = await query('DELETE FROM assets WHERE id = ? AND organization_id = ?', [
      id,
      req.user.organizationId,
    ]);
    if (!result.affectedRows) {
      return next(new AppError('Asset not found.', 404));
    }

    await logActivity({
      userId: req.user.id,
      action: 'DELETE_ASSET',
      module: 'assets',
      recordId: id,
      details: `Deleted asset #${id}`,
      req,
    });

    return sendSuccess(res, null, 'Asset deleted successfully.');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listAssets,
  getAssetById,
  createAsset,
  updateAsset,
  deleteAsset,
};
