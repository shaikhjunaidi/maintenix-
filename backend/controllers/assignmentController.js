const { query, withTransaction } = require('../config/database');
const AppError = require('../utils/AppError');
const { sendSuccess } = require('../utils/helpers');
const { logActivity } = require('../services/auditService');
const { createNotification } = require('../services/notificationService');

async function listAssignments(req, res, next) {
  try {
    const { staffId, status, onlyCurrent } = req.query;
    const conditions = ['mr.organization_id = ?'];
    const params = [req.user.organizationId];

    if (req.user.role === 'staff') {
      conditions.push('ma.staff_id = ?');
      params.push(req.user.id);
    } else if (staffId) {
      conditions.push('ma.staff_id = ?');
      params.push(staffId);
    }

    if (status) {
      conditions.push('ma.status = ?');
      params.push(status);
    }
    if (onlyCurrent !== 'false') {
      conditions.push('ma.is_current = 1');
    }

    const rows = await query(
      `SELECT ma.*,
              mr.request_number, mr.title AS request_title, mr.priority, mr.status AS request_status,
              f.name AS facility_name, f.building,
              a.name AS asset_name,
              mc.name AS category_name,
              s.full_name AS staff_name, s.specialization, s.phone AS staff_phone,
              ab.full_name AS assigned_by_name
       FROM maintenance_assignments ma
       INNER JOIN maintenance_requests mr ON mr.id = ma.request_id
       INNER JOIN facilities f ON f.id = mr.facility_id
       LEFT JOIN assets a ON a.id = mr.asset_id
       INNER JOIN maintenance_categories mc ON mc.id = mr.category_id
       INNER JOIN users s ON s.id = ma.staff_id
       INNER JOIN users ab ON ab.id = ma.assigned_by
       WHERE ${conditions.join(' AND ')}
       ORDER BY ma.deadline ASC, ma.assigned_at DESC`,
      params
    );

    return sendSuccess(res, rows);
  } catch (err) {
    return next(err);
  }
}

async function assignTask(req, res, next) {
  try {
    const { requestId, staffId, deadline, instructions } = req.body;

    const [requests, staffRows] = await Promise.all([
      query(
        'SELECT id, request_number, title, status, requester_id FROM maintenance_requests WHERE id = ? AND organization_id = ? LIMIT 1',
        [requestId, req.user.organizationId]
      ),
      query(
        `SELECT u.id, u.full_name, u.is_active, r.name AS role
         FROM users u INNER JOIN roles r ON r.id = u.role_id
         WHERE u.id = ? AND u.organization_id = ? LIMIT 1`,
        [staffId, req.user.organizationId]
      ),
    ]);

    if (!requests.length) {
      return next(new AppError('Maintenance request not found.', 404));
    }
    const reqRecord = requests[0];

    if (['Closed', 'Rejected'].includes(reqRecord.status)) {
      return next(new AppError(`Cannot assign a request with status "${reqRecord.status}".`, 400));
    }

    if (!staffRows.length || staffRows[0].role !== 'staff') {
      return next(new AppError('Selected assignee must be a Maintenance Staff user.', 400));
    }
    if (!staffRows[0].is_active) {
      return next(new AppError('Cannot assign task to an inactive staff account.', 400));
    }

    const staff = staffRows[0];

    const assignmentId = await withTransaction(async (conn) => {
      const [existingCurrent] = await conn.execute(
        'SELECT id, staff_id FROM maintenance_assignments WHERE request_id = ? AND is_current = 1',
        [requestId]
      );
      const isReassign = existingCurrent.length > 0;

      if (isReassign) {
        await conn.execute(
          `UPDATE maintenance_assignments
           SET is_current = 0, status = 'Reassigned'
           WHERE request_id = ? AND is_current = 1`,
          [requestId]
        );
      }

      const [insertRes] = await conn.execute(
        `INSERT INTO maintenance_assignments
         (request_id, staff_id, assigned_by, instructions, deadline, status, is_current)
         VALUES (?, ?, ?, ?, ?, 'Assigned', 1)`,
        [requestId, staffId, req.user.id, instructions || null, deadline || null]
      );

      const newReqStatus = 'Assigned';
      await conn.execute('UPDATE maintenance_requests SET status = ? WHERE id = ?', [
        newReqStatus,
        requestId,
      ]);

      await conn.execute(
        `INSERT INTO maintenance_updates (request_id, user_id, update_type, old_status, new_status, note)
         VALUES (?, ?, 'Assignment', ?, ?, ?)`,
        [
          requestId,
          req.user.id,
          reqRecord.status,
          newReqStatus,
          `${isReassign ? 'Reassigned' : 'Assigned'} to ${staff.full_name}${instructions ? `: ${instructions}` : '.'}`,
        ]
      );

      await createNotification({
        userId: staff.id,
        relatedRequestId: requestId,
        title: isReassign
          ? `Task Reassigned: ${reqRecord.request_number}`
          : `New Task Assigned: ${reqRecord.request_number}`,
        message: `${reqRecord.title}${deadline ? ` (Due: ${deadline.replace('T', ' ').slice(0, 16)})` : ''}`,
        type: 'assignment',
        connection: conn,
      });

      await createNotification({
        userId: reqRecord.requester_id,
        relatedRequestId: requestId,
        title: `Staff Assigned to ${reqRecord.request_number}`,
        message: `${staff.full_name} has been assigned to resolve "${reqRecord.title}".`,
        type: 'status',
        connection: conn,
      });

      await logActivity({
        userId: req.user.id,
        action: isReassign ? 'REASSIGN_TASK' : 'ASSIGN_TASK',
        module: 'assignments',
        recordId: insertRes.insertId,
        details: `${isReassign ? 'Reassigned' : 'Assigned'} ${reqRecord.request_number} to ${staff.full_name}`,
        req,
        connection: conn,
      });

      return insertRes.insertId;
    });

    const created = await query('SELECT * FROM maintenance_assignments WHERE id = ?', [assignmentId]);
    return sendSuccess(res, created[0], 'Maintenance task assigned successfully.', 201);
  } catch (err) {
    return next(err);
  }
}

async function acceptAssignedTask(req, res, next) {
  try {
    const { id } = req.params;
    const rows = await query(
      `SELECT ma.*, mr.request_number, mr.title
       FROM maintenance_assignments ma
       INNER JOIN maintenance_requests mr ON mr.id = ma.request_id
       WHERE ma.id = ? AND ma.staff_id = ? AND ma.is_current = 1 LIMIT 1`,
      [id, req.user.id]
    );
    if (!rows.length) {
      return next(new AppError('Active assignment not found for your account.', 404));
    }

    await query(
      `UPDATE maintenance_assignments
       SET status = 'Accepted', accepted_at = COALESCE(accepted_at, CURRENT_TIMESTAMP)
       WHERE id = ?`,
      [id]
    );

    await logActivity({
      userId: req.user.id,
      action: 'ACCEPT_TASK',
      module: 'assignments',
      recordId: id,
      details: `Accepted assignment for ${rows[0].request_number}`,
      req,
    });

    return sendSuccess(res, null, 'Task accepted.');
  } catch (err) {
    return next(err);
  }
}

async function updateAssignment(req, res, next) {
  try {
    const { id } = req.params;
    const { staffId, deadline, instructions } = req.body;

    const existing = await query(
      `SELECT ma.*, mr.organization_id, mr.request_number, mr.title
       FROM maintenance_assignments ma
       INNER JOIN maintenance_requests mr ON mr.id = ma.request_id
       WHERE ma.id = ? AND mr.organization_id = ? LIMIT 1`,
      [id, req.user.organizationId]
    );
    if (!existing.length) {
      return next(new AppError('Assignment not found.', 404));
    }

    const current = existing[0];
    if (staffId && Number(staffId) !== current.staff_id) {
      req.body.requestId = current.request_id;
      return assignTask(req, res, next);
    }

    await query('UPDATE maintenance_assignments SET deadline = ?, instructions = ? WHERE id = ?', [
      deadline || null,
      instructions || null,
      id,
    ]);

    await logActivity({
      userId: req.user.id,
      action: 'UPDATE_ASSIGNMENT',
      module: 'assignments',
      recordId: id,
      details: `Updated assignment details for ${current.request_number}`,
      req,
    });

    const updated = await query('SELECT * FROM maintenance_assignments WHERE id = ?', [id]);
    return sendSuccess(res, updated[0], 'Assignment updated.');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listAssignments,
  assignTask,
  acceptAssignedTask,
  updateAssignment,
};
