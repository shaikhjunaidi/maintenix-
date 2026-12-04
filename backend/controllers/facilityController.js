const { query } = require('../config/database');
const AppError = require('../utils/AppError');
const { generateCode, sendSuccess } = require('../utils/helpers');
const { logActivity } = require('../services/auditService');

async function listFacilities(req, res, next) {
  try {
    const { search, status, facilityType, building } = req.query;
    const conditions = ['f.organization_id = ?'];
    const params = [req.user.organizationId];

    if (status) {
      conditions.push('f.status = ?');
      params.push(status);
    }
    if (facilityType) {
      conditions.push('f.facility_type = ?');
      params.push(facilityType);
    }
    if (building) {
      conditions.push('f.building = ?');
      params.push(building);
    }
    if (search) {
      conditions.push('(f.name LIKE ? OR f.facility_code LIKE ? OR f.building LIKE ? OR f.room_number LIKE ?)');
      const term = `%${search.trim()}%`;
      params.push(term, term, term, term);
    }

    const rows = await query(
      `SELECT f.*,
              (SELECT COUNT(*) FROM assets a WHERE a.facility_id = f.id) AS asset_count,
              (SELECT COUNT(*) FROM maintenance_requests mr WHERE mr.facility_id = f.id) AS request_count
       FROM facilities f
       WHERE ${conditions.join(' AND ')}
       ORDER BY f.building ASC, f.floor ASC, f.name ASC`,
      params
    );

    return sendSuccess(res, rows);
  } catch (err) {
    return next(err);
  }
}

async function getFacilityById(req, res, next) {
  try {
    const { id } = req.params;
    const facilities = await query(
      'SELECT * FROM facilities WHERE id = ? AND organization_id = ? LIMIT 1',
      [id, req.user.organizationId]
    );
    if (!facilities.length) {
      return next(new AppError('Facility not found.', 404));
    }

    const [assets, requests] = await Promise.all([
      query(
        `SELECT a.id, a.asset_code, a.name, a.brand_model, a.asset_condition, a.status,
                ac.name AS category_name
         FROM assets a
         INNER JOIN asset_categories ac ON ac.id = a.category_id
         WHERE a.facility_id = ?
         ORDER BY a.name ASC`,
        [id]
      ),
      query(
        `SELECT mr.id, mr.request_number, mr.title, mr.priority, mr.status, mr.created_at,
                mc.name AS category_name, u.full_name AS requester_name
         FROM maintenance_requests mr
         INNER JOIN maintenance_categories mc ON mc.id = mr.category_id
         INNER JOIN users u ON u.id = mr.requester_id
         WHERE mr.facility_id = ?
         ORDER BY mr.created_at DESC
         LIMIT 25`,
        [id]
      ),
    ]);

    return sendSuccess(res, {
      facility: facilities[0],
      assets,
      maintenanceHistory: requests,
    });
  } catch (err) {
    return next(err);
  }
}

async function createFacility(req, res, next) {
  try {
    const { facilityCode, name, facilityType, building, floor, roomNumber, capacity, description, status } =
      req.body;

    const code = facilityCode ? facilityCode.trim().toUpperCase() : generateCode('FAC');

    const result = await query(
      `INSERT INTO facilities
       (organization_id, facility_code, name, facility_type, building, floor, room_number, capacity, description, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.organizationId,
        code,
        name,
        facilityType,
        building,
        floor,
        roomNumber || null,
        capacity ? parseInt(capacity, 10) : null,
        description || null,
        status || 'Active',
      ]
    );

    await logActivity({
      userId: req.user.id,
      action: 'CREATE_FACILITY',
      module: 'facilities',
      recordId: result.insertId,
      details: `Created facility ${code}: ${name}`,
      req,
    });

    const created = await query('SELECT * FROM facilities WHERE id = ?', [result.insertId]);
    return sendSuccess(res, created[0], 'Facility created successfully.', 201);
  } catch (err) {
    return next(err);
  }
}

async function updateFacility(req, res, next) {
  try {
    const { id } = req.params;
    const { facilityCode, name, facilityType, building, floor, roomNumber, capacity, description, status } =
      req.body;

    const existing = await query(
      'SELECT id, facility_code FROM facilities WHERE id = ? AND organization_id = ? LIMIT 1',
      [id, req.user.organizationId]
    );
    if (!existing.length) {
      return next(new AppError('Facility not found.', 404));
    }

    await query(
      `UPDATE facilities
       SET facility_code = ?, name = ?, facility_type = ?, building = ?, floor = ?,
           room_number = ?, capacity = ?, description = ?, status = ?
       WHERE id = ? AND organization_id = ?`,
      [
        facilityCode ? facilityCode.trim().toUpperCase() : existing[0].facility_code,
        name,
        facilityType,
        building,
        floor,
        roomNumber || null,
        capacity ? parseInt(capacity, 10) : null,
        description || null,
        status || 'Active',
        id,
        req.user.organizationId,
      ]
    );

    await logActivity({
      userId: req.user.id,
      action: 'UPDATE_FACILITY',
      module: 'facilities',
      recordId: id,
      details: `Updated facility ${name}`,
      req,
    });

    const updated = await query('SELECT * FROM facilities WHERE id = ?', [id]);
    return sendSuccess(res, updated[0], 'Facility updated successfully.');
  } catch (err) {
    return next(err);
  }
}

async function deleteFacility(req, res, next) {
  try {
    const { id } = req.params;
    const [assetCount, requestCount, pmCount] = await Promise.all([
      query('SELECT COUNT(*) AS cnt FROM assets WHERE facility_id = ?', [id]),
      query('SELECT COUNT(*) AS cnt FROM maintenance_requests WHERE facility_id = ?', [id]),
      query('SELECT COUNT(*) AS cnt FROM preventive_maintenance WHERE facility_id = ?', [id]),
    ]);

    if (assetCount[0].cnt > 0 || requestCount[0].cnt > 0 || pmCount[0].cnt > 0) {
      return next(
        new AppError(
          'Cannot delete facility because it has linked assets, maintenance history, or preventive schedules. Mark it Inactive instead.',
          409
        )
      );
    }

    const result = await query('DELETE FROM facilities WHERE id = ? AND organization_id = ?', [
      id,
      req.user.organizationId,
    ]);
    if (!result.affectedRows) {
      return next(new AppError('Facility not found.', 404));
    }

    await logActivity({
      userId: req.user.id,
      action: 'DELETE_FACILITY',
      module: 'facilities',
      recordId: id,
      details: `Deleted facility #${id}`,
      req,
    });

    return sendSuccess(res, null, 'Facility deleted successfully.');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listFacilities,
  getFacilityById,
  createFacility,
  updateFacility,
  deleteFacility,
};
