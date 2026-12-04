const { query, withTransaction } = require('../config/database');
const AppError = require('../utils/AppError');
const { generateCode, sendSuccess } = require('../utils/helpers');
const { logActivity } = require('../services/auditService');
const { createNotification, notifyAdmins } = require('../services/notificationService');

async function getAuthorizedRequest(requestId, user) {
  const rows = await query(
    `SELECT mr.*,
            f.name AS facility_name, f.facility_code, f.building, f.floor, f.room_number,
            a.name AS asset_name, a.asset_code, a.brand_model,
            mc.name AS category_name,
            req_u.full_name AS requester_name, req_u.email AS requester_email, req_u.employee_code AS requester_code,
            req_u.department AS requester_department, req_u.phone AS requester_phone,
            ver_u.full_name AS verified_by_name,
            cur_ma.id AS current_assignment_id, cur_ma.staff_id AS assigned_staff_id,
            cur_ma.status AS assignment_status, cur_ma.deadline AS assignment_deadline,
            cur_ma.instructions AS assignment_instructions, cur_ma.assigned_at, cur_ma.accepted_at,
            staff_u.full_name AS assigned_staff_name, staff_u.phone AS assigned_staff_phone,
            staff_u.specialization AS assigned_staff_specialization
     FROM maintenance_requests mr
     INNER JOIN facilities f ON f.id = mr.facility_id
     LEFT JOIN assets a ON a.id = mr.asset_id
     INNER JOIN maintenance_categories mc ON mc.id = mr.category_id
     INNER JOIN users req_u ON req_u.id = mr.requester_id
     LEFT JOIN users ver_u ON ver_u.id = mr.verified_by
     LEFT JOIN maintenance_assignments cur_ma ON cur_ma.request_id = mr.id AND cur_ma.is_current = 1
     LEFT JOIN users staff_u ON staff_u.id = cur_ma.staff_id
     WHERE mr.id = ? AND mr.organization_id = ?
     LIMIT 1`,
    [requestId, user.organizationId]
  );

  if (!rows.length) {
    throw new AppError('Maintenance request not found.', 404);
  }

  const request = rows[0];

  if (user.role === 'employee' && request.requester_id !== user.id) {
    throw new AppError('You are not authorized to access this maintenance request.', 403);
  }

  if (user.role === 'staff') {
    const assigned = await query(
      'SELECT id FROM maintenance_assignments WHERE request_id = ? AND staff_id = ? LIMIT 1',
      [requestId, user.id]
    );
    if (!assigned.length) {
      throw new AppError('You are not assigned to this maintenance request.', 403);
    }
  }

  return request;
}

async function listRequests(req, res, next) {
  try {
    const { status, categoryId, priority, facilityId, startDate, endDate, search } = req.query;
    const conditions = ['mr.organization_id = ?'];
    const params = [req.user.organizationId];

    if (req.user.role === 'employee') {
      conditions.push('mr.requester_id = ?');
      params.push(req.user.id);
    } else if (req.user.role === 'staff') {
      conditions.push(
        'EXISTS (SELECT 1 FROM maintenance_assignments ma_s WHERE ma_s.request_id = mr.id AND ma_s.staff_id = ? AND ma_s.is_current = 1)'
      );
      params.push(req.user.id);
    }

    if (status) {
      const statuses = String(status)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (statuses.length === 1) {
        conditions.push('mr.status = ?');
        params.push(statuses[0]);
      } else if (statuses.length > 1) {
        conditions.push(`mr.status IN (${statuses.map(() => '?').join(',')})`);
        params.push(...statuses);
      }
    }
    if (categoryId) {
      conditions.push('mr.category_id = ?');
      params.push(categoryId);
    }
    if (priority) {
      conditions.push('mr.priority = ?');
      params.push(priority);
    }
    if (facilityId) {
      conditions.push('mr.facility_id = ?');
      params.push(facilityId);
    }
    if (startDate) {
      conditions.push('DATE(mr.created_at) >= ?');
      params.push(startDate);
    }
    if (endDate) {
      conditions.push('DATE(mr.created_at) <= ?');
      params.push(endDate);
    }
    if (search) {
      conditions.push(
        '(mr.request_number LIKE ? OR mr.title LIKE ? OR f.name LIKE ? OR a.name LIKE ? OR req_u.full_name LIKE ?)'
      );
      const term = `%${search.trim()}%`;
      params.push(term, term, term, term, term);
    }

    const rows = await query(
      `SELECT mr.id, mr.request_number, mr.title, mr.priority, mr.status, mr.attachment_path,
              mr.created_at, mr.updated_at, mr.resolved_at, mr.closed_at,
              f.id AS facility_id, f.name AS facility_name, f.building, f.facility_code,
              a.id AS asset_id, a.name AS asset_name, a.asset_code,
              mc.id AS category_id, mc.name AS category_name,
              req_u.id AS requester_id, req_u.full_name AS requester_name,
              cur_ma.staff_id AS assigned_staff_id, cur_ma.deadline AS assignment_deadline,
              cur_ma.status AS assignment_status,
              staff_u.full_name AS assigned_staff_name
       FROM maintenance_requests mr
       INNER JOIN facilities f ON f.id = mr.facility_id
       LEFT JOIN assets a ON a.id = mr.asset_id
       INNER JOIN maintenance_categories mc ON mc.id = mr.category_id
       INNER JOIN users req_u ON req_u.id = mr.requester_id
       LEFT JOIN maintenance_assignments cur_ma ON cur_ma.request_id = mr.id AND cur_ma.is_current = 1
       LEFT JOIN users staff_u ON staff_u.id = cur_ma.staff_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY FIELD(mr.priority, 'Critical', 'High', 'Medium', 'Low'), mr.created_at DESC`,
      params
    );

    return sendSuccess(res, rows);
  } catch (err) {
    return next(err);
  }
}

async function createRequest(req, res, next) {
  try {
    const { title, categoryId, facilityId, assetId, description, priority } = req.body;
    const attachmentPath = req.file ? req.file.filename : null;

    const [facilities, categories] = await Promise.all([
      query('SELECT id, name FROM facilities WHERE id = ? AND organization_id = ? LIMIT 1', [
        facilityId,
        req.user.organizationId,
      ]),
      query(
        'SELECT id, name FROM maintenance_categories WHERE id = ? AND organization_id = ? AND is_active = 1 LIMIT 1',
        [categoryId, req.user.organizationId]
      ),
    ]);

    if (!facilities.length) {
      return next(new AppError('Selected facility does not exist.', 400));
    }
    if (!categories.length) {
      return next(new AppError('Selected maintenance category is invalid or inactive.', 400));
    }

    if (assetId) {
      const assets = await query(
        'SELECT id FROM assets WHERE id = ? AND organization_id = ? LIMIT 1',
        [assetId, req.user.organizationId]
      );
      if (!assets.length) {
        return next(new AppError('Selected asset does not exist.', 400));
      }
    }

    const settingRows = await query(
      "SELECT setting_value FROM system_settings WHERE organization_id = ? AND setting_key = 'auto_approve_requests' LIMIT 1",
      [req.user.organizationId]
    );
    const initialStatus = settingRows[0]?.setting_value === 'true' ? 'Approved' : 'Submitted';
    const requestNumber = generateCode('REQ');

    const createdId = await withTransaction(async (conn) => {
      const [insertRes] = await conn.execute(
        `INSERT INTO maintenance_requests
         (organization_id, request_number, requester_id, facility_id, asset_id, category_id,
          title, description, priority, status, attachment_path)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          req.user.organizationId,
          requestNumber,
          req.user.id,
          facilityId,
          assetId || null,
          categoryId,
          title,
          description,
          priority || 'Medium',
          initialStatus,
          attachmentPath,
        ]
      );

      const newId = insertRes.insertId;

      await conn.execute(
        `INSERT INTO maintenance_updates (request_id, user_id, update_type, old_status, new_status, note, photo_path)
         VALUES (?, ?, 'Status Change', NULL, ?, ?, ?)`,
        [
          newId,
          req.user.id,
          initialStatus,
          `Maintenance request submitted by ${req.user.fullName}.`,
          attachmentPath,
        ]
      );

      await notifyAdmins({
        organizationId: req.user.organizationId,
        relatedRequestId: newId,
        title: `New ${priority || 'Medium'} Maintenance Request`,
        message: `${requestNumber}: ${title} (${facilities[0].name})`,
        type: 'request',
        excludeUserId: req.user.id,
        connection: conn,
      });

      await logActivity({
        userId: req.user.id,
        action: 'CREATE_REQUEST',
        module: 'maintenance',
        recordId: newId,
        details: `Submitted request ${requestNumber}: ${title}`,
        req,
        connection: conn,
      });

      return newId;
    });

    const created = await getAuthorizedRequest(createdId, req.user);
    return sendSuccess(res, created, 'Maintenance request submitted successfully.', 201);
  } catch (err) {
    return next(err);
  }
}

async function getRequestDetails(req, res, next) {
  try {
    const request = await getAuthorizedRequest(req.params.id, req.user);

    const internalFilter = req.user.role === 'employee' ? 'AND mu.is_internal = 0' : '';
    const [updates, assignments] = await Promise.all([
      query(
        `SELECT mu.*, u.full_name AS author_name, r.name AS author_role
         FROM maintenance_updates mu
         INNER JOIN users u ON u.id = mu.user_id
         INNER JOIN roles r ON r.id = u.role_id
         WHERE mu.request_id = ? ${internalFilter}
         ORDER BY mu.created_at ASC`,
        [request.id]
      ),
      query(
        `SELECT ma.*, s.full_name AS staff_name, s.email AS staff_email, s.specialization,
                ab.full_name AS assigned_by_name
         FROM maintenance_assignments ma
         INNER JOIN users s ON s.id = ma.staff_id
         INNER JOIN users ab ON ab.id = ma.assigned_by
         WHERE ma.request_id = ?
         ORDER BY ma.assigned_at DESC`,
        [request.id]
      ),
    ]);

    return sendSuccess(res, {
      request,
      updates,
      assignments,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateRequestStatus(req, res, next) {
  try {
    const { status, note, resolutionSummary, rejectionReason } = req.body;
    const photoPath = req.file ? req.file.filename : null;
    const request = await getAuthorizedRequest(req.params.id, req.user);

    const currentStatus = request.status;
    const role = req.user.role;

    const allowedTransitions = {
      admin: {
        Submitted: ['Approved', 'Rejected'],
        Approved: ['Rejected'],
        Resolved: ['Closed', 'Reopened'],
        Closed: ['Reopened'],
        Reopened: ['Approved', 'Rejected'],
      },
      staff: {
        Assigned: ['In Progress'],
        'In Progress': ['Resolved'],
      },
      employee: {
        Resolved: ['Reopened'],
        Closed: ['Reopened'],
      },
    };

    const allowedNext = allowedTransitions[role]?.[currentStatus] || [];
    if (!allowedNext.includes(status)) {
      return next(
        new AppError(
          `Cannot transition request from "${currentStatus}" to "${status}" as ${role}.`,
          400
        )
      );
    }

    if (role === 'staff' && request.assigned_staff_id !== req.user.id) {
      return next(new AppError('Only the currently assigned staff member can update this task.', 403));
    }

    if (status === 'Rejected' && !rejectionReason && !note) {
      return next(new AppError('Please provide a reason for rejecting this request.', 400));
    }

    if (status === 'Resolved' && !resolutionSummary && !note) {
      return next(new AppError('Please provide a resolution summary describing the completed repair.', 400));
    }

    await withTransaction(async (conn) => {
      const updateFields = ['status = ?'];
      const updateParams = [status];

      if (status === 'Rejected') {
        updateFields.push('rejection_reason = ?');
        updateParams.push(rejectionReason || note);
      } else if (status === 'Resolved') {
        updateFields.push('resolution_summary = ?', 'resolved_at = CURRENT_TIMESTAMP');
        updateParams.push(resolutionSummary || note);
      } else if (status === 'Closed') {
        updateFields.push('verified_by = ?', 'closed_at = CURRENT_TIMESTAMP');
        updateParams.push(req.user.id);
      } else if (status === 'Reopened') {
        updateFields.push('resolved_at = NULL', 'closed_at = NULL', 'verified_by = NULL');
      }

      updateParams.push(request.id);
      await conn.execute(
        `UPDATE maintenance_requests SET ${updateFields.join(', ')} WHERE id = ?`,
        updateParams
      );

      if (role === 'staff' && request.current_assignment_id) {
        if (status === 'In Progress') {
          await conn.execute(
            `UPDATE maintenance_assignments
             SET status = 'In Progress', accepted_at = COALESCE(accepted_at, CURRENT_TIMESTAMP)
             WHERE id = ?`,
            [request.current_assignment_id]
          );
        } else if (status === 'Resolved') {
          await conn.execute(
            `UPDATE maintenance_assignments
             SET status = 'Completed', completed_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [request.current_assignment_id]
          );
        }
      }

      const updateType = status === 'Closed' ? 'Verification' : 'Status Change';
      const auditNote =
        note ||
        resolutionSummary ||
        rejectionReason ||
        `Status changed from ${currentStatus} to ${status}.`;

      await conn.execute(
        `INSERT INTO maintenance_updates (request_id, user_id, update_type, old_status, new_status, note, photo_path)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [request.id, req.user.id, updateType, currentStatus, status, auditNote, photoPath]
      );

      if (request.requester_id !== req.user.id) {
        await createNotification({
          userId: request.requester_id,
          relatedRequestId: request.id,
          title: `Request ${request.request_number} ${status}`,
          message: `${request.title} — status updated to ${status}.`,
          type: status === 'Resolved' || status === 'Closed' ? 'completion' : 'status',
          connection: conn,
        });
      }

      if (status === 'Resolved' || status === 'Reopened') {
        await notifyAdmins({
          organizationId: req.user.organizationId,
          relatedRequestId: request.id,
          title: `Request ${request.request_number} ${status}`,
          message: `${req.user.fullName} marked "${request.title}" as ${status}.`,
          type: status === 'Resolved' ? 'completion' : 'status',
          excludeUserId: req.user.id,
          connection: conn,
        });
      }

      if (status === 'Reopened' && request.assigned_staff_id && request.assigned_staff_id !== req.user.id) {
        await createNotification({
          userId: request.assigned_staff_id,
          relatedRequestId: request.id,
          title: `Request ${request.request_number} Reopened`,
          message: `Reopened by ${req.user.fullName}: ${auditNote}`,
          type: 'status',
          connection: conn,
        });
      }

      await logActivity({
        userId: req.user.id,
        action: `STATUS_${status.toUpperCase().replace(/\s+/g, '_')}`,
        module: 'maintenance',
        recordId: request.id,
        details: `${request.request_number} transitioned ${currentStatus} -> ${status}`,
        req,
        connection: conn,
      });
    });

    const updated = await getAuthorizedRequest(request.id, req.user);
    return sendSuccess(res, updated, `Request status updated to ${status}.`);
  } catch (err) {
    return next(err);
  }
}

async function addComment(req, res, next) {
  try {
    const { note, isInternal } = req.body;
    const photoPath = req.file ? req.file.filename : null;
    const request = await getAuthorizedRequest(req.params.id, req.user);

    const internalFlag = req.user.role !== 'employee' && (isInternal === true || isInternal === 'true') ? 1 : 0;
    const updateType = req.user.role === 'staff' ? 'Progress Note' : 'Comment';

    await withTransaction(async (conn) => {
      await conn.execute(
        `INSERT INTO maintenance_updates (request_id, user_id, update_type, note, photo_path, is_internal)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [request.id, req.user.id, updateType, note, photoPath, internalFlag]
      );

      if (!internalFlag && request.requester_id !== req.user.id) {
        await createNotification({
          userId: request.requester_id,
          relatedRequestId: request.id,
          title: `New Update on ${request.request_number}`,
          message: `${req.user.fullName}: ${note.slice(0, 120)}`,
          type: 'status',
          connection: conn,
        });
      }

      if (request.assigned_staff_id && request.assigned_staff_id !== req.user.id) {
        await createNotification({
          userId: request.assigned_staff_id,
          relatedRequestId: request.id,
          title: `New Comment on ${request.request_number}`,
          message: `${req.user.fullName}: ${note.slice(0, 120)}`,
          type: 'status',
          connection: conn,
        });
      }

      await logActivity({
        userId: req.user.id,
        action: 'ADD_COMMENT',
        module: 'maintenance',
        recordId: request.id,
        details: `Added ${updateType.toLowerCase()} on ${request.request_number}`,
        req,
        connection: conn,
      });
    });

    return sendSuccess(res, null, 'Update posted successfully.', 201);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listRequests,
  createRequest,
  getRequestDetails,
  updateRequestStatus,
  addComment,
};
