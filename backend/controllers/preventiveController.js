const { query, withTransaction } = require('../config/database');
const AppError = require('../utils/AppError');
const { generateCode, calculateNextDueDate, sendSuccess } = require('../utils/helpers');
const { logActivity } = require('../services/auditService');
const { createNotification, notifyAdmins } = require('../services/notificationService');

async function listPreventiveSchedules(req, res, next) {
  try {
    const { status, filter, search } = req.query;
    const conditions = ['pm.organization_id = ?'];
    const params = [req.user.organizationId];

    if (req.user.role === 'staff') {
      conditions.push('pm.assigned_staff_id = ?');
      params.push(req.user.id);
    }
    if (status) {
      conditions.push('pm.status = ?');
      params.push(status);
    }
    if (filter === 'overdue') {
      conditions.push("pm.status = 'Active' AND pm.next_due_date < CURDATE()");
    } else if (filter === 'upcoming') {
      conditions.push("pm.status = 'Active' AND pm.next_due_date >= CURDATE() AND pm.next_due_date <= DATE_ADD(CURDATE(), INTERVAL 14 DAY)");
    }
    if (search) {
      conditions.push('(pm.title LIKE ? OR pm.schedule_code LIKE ? OR pm.maintenance_type LIKE ?)');
      const term = `%${search.trim()}%`;
      params.push(term, term, term);
    }

    const rows = await query(
      `SELECT pm.*,
              CASE
                WHEN pm.status = 'Active' AND pm.next_due_date < CURDATE() THEN 1
                ELSE 0
              END AS is_overdue,
              DATEDIFF(pm.next_due_date, CURDATE()) AS days_until_due,
              f.name AS facility_name, f.facility_code,
              a.name AS asset_name, a.asset_code,
              u.full_name AS assigned_staff_name
       FROM preventive_maintenance pm
       LEFT JOIN facilities f ON f.id = pm.facility_id
       LEFT JOIN assets a ON a.id = pm.asset_id
       LEFT JOIN users u ON u.id = pm.assigned_staff_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY pm.next_due_date ASC`,
      params
    );

    return sendSuccess(res, rows);
  } catch (err) {
    return next(err);
  }
}

async function createPreventiveSchedule(req, res, next) {
  try {
    const {
      title,
      maintenanceType,
      facilityId,
      assetId,
      assignedStaffId,
      frequency,
      customIntervalDays,
      startDate,
      instructions,
    } = req.body;

    if (!facilityId && !assetId) {
      return next(new AppError('Please select at least a facility or an asset.', 400));
    }

    if (assignedStaffId) {
      const staff = await query(
        `SELECT u.id, u.is_active, r.name AS role
         FROM users u INNER JOIN roles r ON r.id = u.role_id
         WHERE u.id = ? AND u.organization_id = ? LIMIT 1`,
        [assignedStaffId, req.user.organizationId]
      );
      if (!staff.length || staff[0].role !== 'staff' || !staff[0].is_active) {
        return next(new AppError('Assigned staff member must be an active Maintenance Staff user.', 400));
      }
    }

    const scheduleCode = generateCode('PM');
    const result = await query(
      `INSERT INTO preventive_maintenance
       (organization_id, schedule_code, title, maintenance_type, facility_id, asset_id,
        assigned_staff_id, frequency, custom_interval_days, start_date, next_due_date, instructions, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.organizationId,
        scheduleCode,
        title,
        maintenanceType,
        facilityId || null,
        assetId || null,
        assignedStaffId || null,
        frequency,
        frequency === 'Custom' ? parseInt(customIntervalDays, 10) || 30 : null,
        startDate,
        startDate,
        instructions || null,
        req.user.id,
      ]
    );

    if (assignedStaffId) {
      await createNotification({
        userId: assignedStaffId,
        relatedPmId: result.insertId,
        title: `New Preventive Schedule: ${scheduleCode}`,
        message: `${title} (${frequency}) — first due on ${startDate}.`,
        type: 'preventive',
      });
    }

    await logActivity({
      userId: req.user.id,
      action: 'CREATE_PM_SCHEDULE',
      module: 'preventive_maintenance',
      recordId: result.insertId,
      details: `Created preventive schedule ${scheduleCode}: ${title}`,
      req,
    });

    const created = await query('SELECT * FROM preventive_maintenance WHERE id = ?', [result.insertId]);
    return sendSuccess(res, created[0], 'Preventive maintenance schedule created.', 201);
  } catch (err) {
    return next(err);
  }
}

async function updatePreventiveSchedule(req, res, next) {
  try {
    const { id } = req.params;
    const {
      title,
      maintenanceType,
      facilityId,
      assetId,
      assignedStaffId,
      frequency,
      customIntervalDays,
      nextDueDate,
      instructions,
      status,
    } = req.body;

    const existing = await query(
      'SELECT * FROM preventive_maintenance WHERE id = ? AND organization_id = ? LIMIT 1',
      [id, req.user.organizationId]
    );
    if (!existing.length) {
      return next(new AppError('Preventive schedule not found.', 404));
    }

    await query(
      `UPDATE preventive_maintenance
       SET title = ?, maintenance_type = ?, facility_id = ?, asset_id = ?, assigned_staff_id = ?,
           frequency = ?, custom_interval_days = ?, next_due_date = ?, instructions = ?, status = ?
       WHERE id = ? AND organization_id = ?`,
      [
        title,
        maintenanceType,
        facilityId || null,
        assetId || null,
        assignedStaffId || null,
        frequency,
        frequency === 'Custom' ? parseInt(customIntervalDays, 10) || 30 : null,
        nextDueDate || existing[0].next_due_date,
        instructions || null,
        status || existing[0].status,
        id,
        req.user.organizationId,
      ]
    );

    await logActivity({
      userId: req.user.id,
      action: 'UPDATE_PM_SCHEDULE',
      module: 'preventive_maintenance',
      recordId: id,
      details: `Updated preventive schedule ${existing[0].schedule_code}`,
      req,
    });

    const updated = await query('SELECT * FROM preventive_maintenance WHERE id = ?', [id]);
    return sendSuccess(res, updated[0], 'Preventive maintenance schedule updated.');
  } catch (err) {
    return next(err);
  }
}

async function completePreventiveCycle(req, res, next) {
  try {
    const { id } = req.params;
    const { completionNotes } = req.body;

    const rows = await query(
      'SELECT * FROM preventive_maintenance WHERE id = ? AND organization_id = ? LIMIT 1',
      [id, req.user.organizationId]
    );
    if (!rows.length) {
      return next(new AppError('Preventive maintenance schedule not found.', 404));
    }

    const schedule = rows[0];
    if (req.user.role === 'staff' && schedule.assigned_staff_id !== req.user.id) {
      return next(new AppError('You are not assigned to this preventive schedule.', 403));
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    const nextDue = calculateNextDueDate(todayStr, schedule.frequency, schedule.custom_interval_days);

    await withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE preventive_maintenance
         SET last_completed_at = CURRENT_TIMESTAMP,
             last_completion_notes = ?,
             next_due_date = ?
         WHERE id = ?`,
        [completionNotes || 'Scheduled inspection completed.', nextDue, id]
      );

      await notifyAdmins({
        organizationId: req.user.organizationId,
        relatedPmId: schedule.id,
        title: `Preventive Maintenance Completed: ${schedule.schedule_code}`,
        message: `${req.user.fullName} completed "${schedule.title}". Next due: ${nextDue}.`,
        type: 'preventive',
        excludeUserId: req.user.id,
        connection: conn,
      });

      await logActivity({
        userId: req.user.id,
        action: 'COMPLETE_PM_CYCLE',
        module: 'preventive_maintenance',
        recordId: schedule.id,
        details: `Completed ${schedule.schedule_code}; next due date set to ${nextDue}`,
        req,
        connection: conn,
      });
    });

    const updated = await query('SELECT * FROM preventive_maintenance WHERE id = ?', [id]);
    return sendSuccess(res, updated[0], `Maintenance recorded. Next due date: ${nextDue}.`);
  } catch (err) {
    return next(err);
  }
}

async function deletePreventiveSchedule(req, res, next) {
  try {
    const result = await query(
      'DELETE FROM preventive_maintenance WHERE id = ? AND organization_id = ?',
      [req.params.id, req.user.organizationId]
    );
    if (!result.affectedRows) {
      return next(new AppError('Preventive schedule not found.', 404));
    }

    await logActivity({
      userId: req.user.id,
      action: 'DELETE_PM_SCHEDULE',
      module: 'preventive_maintenance',
      recordId: req.params.id,
      details: `Deleted preventive schedule #${req.params.id}`,
      req,
    });

    return sendSuccess(res, null, 'Preventive schedule deleted.');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listPreventiveSchedules,
  createPreventiveSchedule,
  updatePreventiveSchedule,
  completePreventiveCycle,
  deletePreventiveSchedule,
};
