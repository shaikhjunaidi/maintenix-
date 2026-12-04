const { query } = require('../config/database');
const { escapeCsvCell, sendSuccess } = require('../utils/helpers');

function sendCsv(res, filename, headers, rows) {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.status(200).send(lines.join('\r\n'));
}

async function getDashboardStats(req, res, next) {
  try {
    const orgId = req.user.organizationId;

    if (req.user.role === 'admin') {
      const [
        requestStatsRows,
        entityCountsRows,
        categoryStats,
        monthlyTrends,
        priorityStats,
        recentRequests,
        recentActivities,
        pmAlerts,
      ] = await Promise.all([
        query(
          `SELECT
             COUNT(*) AS totalRequests,
             SUM(CASE WHEN status IN ('Submitted', 'Approved', 'Reopened') THEN 1 ELSE 0 END) AS pendingRequests,
             SUM(CASE WHEN status = 'Assigned' THEN 1 ELSE 0 END) AS assignedRequests,
             SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END) AS inProgressRequests,
             SUM(CASE WHEN status IN ('Resolved', 'Closed') THEN 1 ELSE 0 END) AS completedRequests,
             SUM(CASE WHEN status = 'Rejected' THEN 1 ELSE 0 END) AS rejectedRequests
           FROM maintenance_requests
           WHERE organization_id = ?`,
          [orgId]
        ),
        query(
          `SELECT
             (SELECT COUNT(*) FROM facilities WHERE organization_id = ?) AS totalFacilities,
             (SELECT COUNT(*) FROM assets WHERE organization_id = ?) AS totalAssets,
             (SELECT COUNT(*) FROM users u INNER JOIN roles r ON r.id = u.role_id
              WHERE u.organization_id = ? AND r.name = 'staff' AND u.is_active = 1) AS totalStaff`,
          [orgId, orgId, orgId]
        ),
        query(
          `SELECT mc.name AS category, COUNT(mr.id) AS total
           FROM maintenance_categories mc
           LEFT JOIN maintenance_requests mr ON mr.category_id = mc.id AND mr.organization_id = ?
           WHERE mc.organization_id = ? AND mc.is_active = 1
           GROUP BY mc.id, mc.name
           ORDER BY total DESC, mc.name ASC`,
          [orgId, orgId]
        ),
        query(
          `SELECT DATE_FORMAT(created_at, '%Y-%m') AS month,
                  DATE_FORMAT(created_at, '%b %Y') AS label,
                  COUNT(*) AS total,
                  SUM(CASE WHEN status IN ('Resolved', 'Closed') THEN 1 ELSE 0 END) AS completed
           FROM maintenance_requests
           WHERE organization_id = ? AND created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
           GROUP BY month, label
           ORDER BY month ASC`,
          [orgId]
        ),
        query(
          `SELECT priority, COUNT(*) AS total
           FROM maintenance_requests
           WHERE organization_id = ?
           GROUP BY priority`,
          [orgId]
        ),
        query(
          `SELECT mr.id, mr.request_number, mr.title, mr.priority, mr.status, mr.created_at,
                  f.name AS facility_name, mc.name AS category_name, u.full_name AS requester_name
           FROM maintenance_requests mr
           INNER JOIN facilities f ON f.id = mr.facility_id
           INNER JOIN maintenance_categories mc ON mc.id = mr.category_id
           INNER JOIN users u ON u.id = mr.requester_id
           WHERE mr.organization_id = ?
           ORDER BY mr.created_at DESC
           LIMIT 8`,
          [orgId]
        ),
        query(
          `SELECT al.*, u.full_name AS user_name
           FROM activity_logs al
           LEFT JOIN users u ON u.id = al.user_id
           ORDER BY al.created_at DESC
           LIMIT 10`
        ),
        query(
          `SELECT pm.id, pm.schedule_code, pm.title, pm.next_due_date, pm.status,
                  CASE WHEN pm.next_due_date < CURDATE() THEN 1 ELSE 0 END AS is_overdue,
                  u.full_name AS assigned_staff_name
           FROM preventive_maintenance pm
           LEFT JOIN users u ON u.id = pm.assigned_staff_id
           WHERE pm.organization_id = ? AND pm.status = 'Active'
             AND pm.next_due_date <= DATE_ADD(CURDATE(), INTERVAL 14 DAY)
           ORDER BY pm.next_due_date ASC
           LIMIT 6`,
          [orgId]
        ),
      ]);

      return sendSuccess(res, {
        stats: { ...requestStatsRows[0], ...entityCountsRows[0] },
        categoryStats,
        monthlyTrends,
        priorityStats,
        recentRequests,
        recentActivities,
        pmAlerts,
      });
    }

    if (req.user.role === 'employee') {
      const [summaryRows, recentRequests, recentUpdates] = await Promise.all([
        query(
          `SELECT
             COUNT(*) AS totalRequests,
             SUM(CASE WHEN status IN ('Submitted', 'Approved', 'Assigned', 'Reopened') THEN 1 ELSE 0 END) AS pendingRequests,
             SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END) AS inProgressRequests,
             SUM(CASE WHEN status IN ('Resolved', 'Closed') THEN 1 ELSE 0 END) AS resolvedRequests
           FROM maintenance_requests
           WHERE requester_id = ? AND organization_id = ?`,
          [req.user.id, orgId]
        ),
        query(
          `SELECT mr.id, mr.request_number, mr.title, mr.priority, mr.status, mr.created_at,
                  f.name AS facility_name, mc.name AS category_name,
                  staff_u.full_name AS assigned_staff_name
           FROM maintenance_requests mr
           INNER JOIN facilities f ON f.id = mr.facility_id
           INNER JOIN maintenance_categories mc ON mc.id = mr.category_id
           LEFT JOIN maintenance_assignments ma ON ma.request_id = mr.id AND ma.is_current = 1
           LEFT JOIN users staff_u ON staff_u.id = ma.staff_id
           WHERE mr.requester_id = ? AND mr.organization_id = ?
           ORDER BY mr.created_at DESC
           LIMIT 8`,
          [req.user.id, orgId]
        ),
        query(
          `SELECT mu.id, mu.request_id, mu.update_type, mu.old_status, mu.new_status, mu.note, mu.created_at,
                  mr.request_number, mr.title, u.full_name AS author_name
           FROM maintenance_updates mu
           INNER JOIN maintenance_requests mr ON mr.id = mu.request_id
           INNER JOIN users u ON u.id = mu.user_id
           WHERE mr.requester_id = ? AND mu.is_internal = 0
           ORDER BY mu.created_at DESC
           LIMIT 8`,
          [req.user.id]
        ),
      ]);

      return sendSuccess(res, {
        stats: summaryRows[0],
        recentRequests,
        recentUpdates,
      });
    }

    // Maintenance Staff Dashboard
    const [staffStatsRows, recentTasks, upcomingPm] = await Promise.all([
      query(
        `SELECT
           COUNT(*) AS totalAssigned,
           SUM(CASE WHEN mr.status = 'Assigned' THEN 1 ELSE 0 END) AS pendingTasks,
           SUM(CASE WHEN mr.status = 'In Progress' THEN 1 ELSE 0 END) AS inProgressTasks,
           SUM(CASE WHEN mr.status IN ('Resolved', 'Closed') THEN 1 ELSE 0 END) AS completedTasks,
           SUM(CASE WHEN ma.deadline IS NOT NULL AND ma.deadline < NOW() AND mr.status IN ('Assigned', 'In Progress') THEN 1 ELSE 0 END) AS overdueTasks
         FROM maintenance_assignments ma
         INNER JOIN maintenance_requests mr ON mr.id = ma.request_id
         WHERE ma.staff_id = ? AND ma.is_current = 1`,
        [req.user.id]
      ),
      query(
        `SELECT mr.id, mr.request_number, mr.title, mr.priority, mr.status,
                ma.id AS assignment_id, ma.deadline, ma.status AS assignment_status, ma.assigned_at,
                f.name AS facility_name, f.building, mc.name AS category_name
         FROM maintenance_assignments ma
         INNER JOIN maintenance_requests mr ON mr.id = ma.request_id
         INNER JOIN facilities f ON f.id = mr.facility_id
         INNER JOIN maintenance_categories mc ON mc.id = mr.category_id
         WHERE ma.staff_id = ? AND ma.is_current = 1 AND mr.status IN ('Assigned', 'In Progress')
         ORDER BY ma.deadline IS NULL, ma.deadline ASC, ma.assigned_at DESC
         LIMIT 8`,
        [req.user.id]
      ),
      query(
        `SELECT pm.id, pm.schedule_code, pm.title, pm.maintenance_type, pm.next_due_date, pm.frequency,
                CASE WHEN pm.next_due_date < CURDATE() THEN 1 ELSE 0 END AS is_overdue,
                f.name AS facility_name, a.name AS asset_name
         FROM preventive_maintenance pm
         LEFT JOIN facilities f ON f.id = pm.facility_id
         LEFT JOIN assets a ON a.id = pm.asset_id
         WHERE pm.assigned_staff_id = ? AND pm.status = 'Active'
         ORDER BY pm.next_due_date ASC
         LIMIT 6`,
        [req.user.id]
      ),
    ]);

    return sendSuccess(res, {
      stats: staffStatsRows[0],
      recentTasks,
      upcomingPm,
    });
  } catch (err) {
    return next(err);
  }
}

async function getMaintenanceReport(req, res, next) {
  try {
    const { startDate, endDate, status, categoryId, priority, search, format } = req.query;
    const conditions = ['mr.organization_id = ?'];
    const params = [req.user.organizationId];

    if (startDate) {
      conditions.push('DATE(mr.created_at) >= ?');
      params.push(startDate);
    }
    if (endDate) {
      conditions.push('DATE(mr.created_at) <= ?');
      params.push(endDate);
    }
    if (status) {
      conditions.push('mr.status = ?');
      params.push(status);
    }
    if (categoryId) {
      conditions.push('mr.category_id = ?');
      params.push(categoryId);
    }
    if (priority) {
      conditions.push('mr.priority = ?');
      params.push(priority);
    }
    if (search) {
      conditions.push('(mr.request_number LIKE ? OR mr.title LIKE ? OR f.name LIKE ?)');
      const term = `%${search.trim()}%`;
      params.push(term, term, term);
    }

    const whereClause = conditions.join(' AND ');

    const rows = await query(
      `SELECT mr.id, mr.request_number, mr.title, mr.priority, mr.status,
              mr.created_at, mr.resolved_at, mr.closed_at,
              mc.name AS category_name, f.name AS facility_name, f.building,
              a.name AS asset_name, req_u.full_name AS requester_name,
              staff_u.full_name AS assigned_staff_name
       FROM maintenance_requests mr
       INNER JOIN maintenance_categories mc ON mc.id = mr.category_id
       INNER JOIN facilities f ON f.id = mr.facility_id
       LEFT JOIN assets a ON a.id = mr.asset_id
       INNER JOIN users req_u ON req_u.id = mr.requester_id
       LEFT JOIN maintenance_assignments cur_ma ON cur_ma.request_id = mr.id AND cur_ma.is_current = 1
       LEFT JOIN users staff_u ON staff_u.id = cur_ma.staff_id
       WHERE ${whereClause}
       ORDER BY mr.created_at DESC`,
      params
    );

    if (format === 'csv') {
      return sendCsv(
        res,
        `maintenix-maintenance-report-${new Date().toISOString().slice(0, 10)}.csv`,
        ['Request No', 'Title', 'Category', 'Facility', 'Asset', 'Priority', 'Status', 'Requester', 'Assigned Staff', 'Created At', 'Resolved At'],
        rows.map((r) => [
          r.request_number,
          r.title,
          r.category_name,
          r.facility_name,
          r.asset_name || '-',
          r.priority,
          r.status,
          r.requester_name,
          r.assigned_staff_name || 'Unassigned',
          r.created_at ? new Date(r.created_at).toISOString() : '',
          r.resolved_at ? new Date(r.resolved_at).toISOString() : '',
        ])
      );
    }

    const [byStatus, byPriority, byCategory, monthlyActivity] = await Promise.all([
      query(
        `SELECT mr.status, COUNT(*) AS total
         FROM maintenance_requests mr INNER JOIN facilities f ON f.id = mr.facility_id
         WHERE ${whereClause} GROUP BY mr.status`,
        params
      ),
      query(
        `SELECT mr.priority, COUNT(*) AS total
         FROM maintenance_requests mr INNER JOIN facilities f ON f.id = mr.facility_id
         WHERE ${whereClause} GROUP BY mr.priority`,
        params
      ),
      query(
        `SELECT mc.name AS category, COUNT(*) AS total
         FROM maintenance_requests mr
         INNER JOIN facilities f ON f.id = mr.facility_id
         INNER JOIN maintenance_categories mc ON mc.id = mr.category_id
         WHERE ${whereClause} GROUP BY mc.id, mc.name ORDER BY total DESC`,
        params
      ),
      query(
        `SELECT DATE_FORMAT(mr.created_at, '%Y-%m') AS month,
                DATE_FORMAT(mr.created_at, '%b %Y') AS label,
                COUNT(*) AS total,
                SUM(CASE WHEN mr.status IN ('Resolved', 'Closed') THEN 1 ELSE 0 END) AS completed
         FROM maintenance_requests mr INNER JOIN facilities f ON f.id = mr.facility_id
         WHERE ${whereClause}
         GROUP BY month, label ORDER BY month ASC`,
        params
      ),
    ]);

    return sendSuccess(res, {
      requests: rows,
      summary: {
        total: rows.length,
        pending: rows.filter((r) => ['Submitted', 'Approved', 'Assigned', 'In Progress', 'Reopened'].includes(r.status)).length,
        completed: rows.filter((r) => ['Resolved', 'Closed'].includes(r.status)).length,
        rejected: rows.filter((r) => r.status === 'Rejected').length,
      },
      breakdowns: { byStatus, byPriority, byCategory, monthlyActivity },
    });
  } catch (err) {
    return next(err);
  }
}

async function getAssetsAndFacilitiesReport(req, res, next) {
  try {
    const orgId = req.user.organizationId;
    const { format } = req.query;

    const [facilityWise, assetWise] = await Promise.all([
      query(
        `SELECT f.id, f.facility_code, f.name, f.facility_type, f.building, f.status,
                COUNT(DISTINCT a.id) AS asset_count,
                COUNT(DISTINCT mr.id) AS total_requests,
                SUM(CASE WHEN mr.status IN ('Resolved', 'Closed') THEN 1 ELSE 0 END) AS resolved_requests
         FROM facilities f
         LEFT JOIN assets a ON a.facility_id = f.id
         LEFT JOIN maintenance_requests mr ON mr.facility_id = f.id
         WHERE f.organization_id = ?
         GROUP BY f.id
         ORDER BY total_requests DESC, f.name ASC`,
        [orgId]
      ),
      query(
        `SELECT a.id, a.asset_code, a.name, a.asset_condition, a.status,
                ac.name AS category_name, f.name AS facility_name,
                COUNT(mr.id) AS request_count
         FROM assets a
         INNER JOIN asset_categories ac ON ac.id = a.category_id
         INNER JOIN facilities f ON f.id = a.facility_id
         LEFT JOIN maintenance_requests mr ON mr.asset_id = a.id
         WHERE a.organization_id = ?
         GROUP BY a.id
         ORDER BY request_count DESC, a.name ASC`,
        [orgId]
      ),
    ]);

    if (format === 'csv') {
      return sendCsv(
        res,
        `maintenix-assets-report-${new Date().toISOString().slice(0, 10)}.csv`,
        ['Asset Code', 'Asset Name', 'Category', 'Facility', 'Condition', 'Status', 'Maintenance Count'],
        assetWise.map((a) => [
          a.asset_code,
          a.name,
          a.category_name,
          a.facility_name,
          a.asset_condition,
          a.status,
          a.request_count,
        ])
      );
    }

    return sendSuccess(res, { facilityWise, assetWise });
  } catch (err) {
    return next(err);
  }
}

async function getStaffReport(req, res, next) {
  try {
    const orgId = req.user.organizationId;
    const { format } = req.query;

    const rows = await query(
      `SELECT u.id, u.employee_code, u.full_name, u.email, u.specialization, u.is_active,
              COUNT(ma.id) AS total_assignments,
              SUM(CASE WHEN ma.status = 'Completed' THEN 1 ELSE 0 END) AS completed_tasks,
              SUM(CASE WHEN ma.is_current = 1 AND ma.status IN ('Assigned', 'Accepted', 'In Progress') THEN 1 ELSE 0 END) AS active_tasks,
              SUM(CASE WHEN ma.is_current = 1 AND ma.deadline IS NOT NULL AND ma.deadline < NOW() AND ma.status IN ('Assigned', 'Accepted', 'In Progress') THEN 1 ELSE 0 END) AS overdue_tasks
       FROM users u
       INNER JOIN roles r ON r.id = u.role_id
       LEFT JOIN maintenance_assignments ma ON ma.staff_id = u.id
       WHERE u.organization_id = ? AND r.name = 'staff'
       GROUP BY u.id
       ORDER BY completed_tasks DESC, u.full_name ASC`,
      [orgId]
    );

    if (format === 'csv') {
      return sendCsv(
        res,
        `maintenix-staff-performance-${new Date().toISOString().slice(0, 10)}.csv`,
        ['Employee Code', 'Staff Name', 'Specialization', 'Status', 'Total Assigned', 'Completed', 'Active', 'Overdue'],
        rows.map((s) => [
          s.employee_code,
          s.full_name,
          s.specialization || '-',
          s.is_active ? 'Active' : 'Inactive',
          s.total_assignments,
          s.completed_tasks,
          s.active_tasks,
          s.overdue_tasks,
        ])
      );
    }

    return sendSuccess(res, rows);
  } catch (err) {
    return next(err);
  }
}

async function getPreventiveReport(req, res, next) {
  try {
    const orgId = req.user.organizationId;
    const { format } = req.query;

    const rows = await query(
      `SELECT pm.id, pm.schedule_code, pm.title, pm.maintenance_type, pm.frequency,
              pm.next_due_date, pm.last_completed_at, pm.last_completion_notes, pm.status,
              CASE WHEN pm.status = 'Active' AND pm.next_due_date < CURDATE() THEN 1 ELSE 0 END AS is_overdue,
              f.name AS facility_name, a.name AS asset_name, u.full_name AS assigned_staff_name
       FROM preventive_maintenance pm
       LEFT JOIN facilities f ON f.id = pm.facility_id
       LEFT JOIN assets a ON a.id = pm.asset_id
       LEFT JOIN users u ON u.id = pm.assigned_staff_id
       WHERE pm.organization_id = ?
       ORDER BY pm.next_due_date ASC`,
      [orgId]
    );

    if (format === 'csv') {
      return sendCsv(
        res,
        `maintenix-preventive-report-${new Date().toISOString().slice(0, 10)}.csv`,
        ['Schedule Code', 'Title', 'Type', 'Frequency', 'Facility', 'Asset', 'Assigned Staff', 'Next Due', 'Last Completed', 'Status'],
        rows.map((p) => [
          p.schedule_code,
          p.title,
          p.maintenance_type,
          p.frequency,
          p.facility_name || '-',
          p.asset_name || '-',
          p.assigned_staff_name || 'Unassigned',
          p.next_due_date ? String(p.next_due_date).slice(0, 10) : '',
          p.last_completed_at ? new Date(p.last_completed_at).toISOString() : 'Never',
          p.status,
        ])
      );
    }

    return sendSuccess(res, rows);
  } catch (err) {
    return next(err);
  }
}

async function listActivityLogs(req, res, next) {
  try {
    const { module: moduleName, search } = req.query;
    const conditions = ['1 = 1'];
    const params = [];

    if (moduleName) {
      conditions.push('al.module = ?');
      params.push(moduleName);
    }
    if (search) {
      conditions.push('(al.action LIKE ? OR al.details LIKE ? OR u.full_name LIKE ?)');
      const term = `%${search.trim()}%`;
      params.push(term, term, term);
    }

    const rows = await query(
      `SELECT al.*, u.full_name AS user_name, u.employee_code, r.name AS user_role
       FROM activity_logs al
       LEFT JOIN users u ON u.id = al.user_id
       LEFT JOIN roles r ON r.id = u.role_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY al.created_at DESC
       LIMIT 200`,
      params
    );

    return sendSuccess(res, rows);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getDashboardStats,
  getMaintenanceReport,
  getAssetsAndFacilitiesReport,
  getStaffReport,
  getPreventiveReport,
  listActivityLogs,
};
