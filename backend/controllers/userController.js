const bcrypt = require('bcrypt');
const { query } = require('../config/database');
const AppError = require('../utils/AppError');
const { generateCode, sendSuccess } = require('../utils/helpers');
const { logActivity } = require('../services/auditService');

async function listUsers(req, res, next) {
  try {
    const { role, status, search } = req.query;
    const conditions = ['u.organization_id = ?'];
    const params = [req.user.organizationId];

    if (role) {
      conditions.push('r.name = ?');
      params.push(role);
    }
    if (status === 'active') {
      conditions.push('u.is_active = 1');
    } else if (status === 'inactive') {
      conditions.push('u.is_active = 0');
    }
    if (search) {
      conditions.push('(u.full_name LIKE ? OR u.email LIKE ? OR u.employee_code LIKE ? OR u.department LIKE ?)');
      const term = `%${search.trim()}%`;
      params.push(term, term, term, term);
    }

    const rows = await query(
      `SELECT u.id, u.employee_code, u.full_name, u.email, u.phone, u.department,
              u.designation, u.specialization, u.is_active, u.last_login_at, u.created_at,
              r.name AS role, r.display_name AS role_display,
              (SELECT COUNT(*) FROM maintenance_assignments ma
               WHERE ma.staff_id = u.id AND ma.is_current = 1 AND ma.status IN ('Assigned', 'Accepted', 'In Progress')) AS active_tasks,
              (SELECT COUNT(*) FROM maintenance_assignments ma
               WHERE ma.staff_id = u.id AND ma.status = 'Completed') AS completed_tasks
       FROM users u
       INNER JOIN roles r ON r.id = u.role_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY u.created_at DESC`,
      params
    );

    return sendSuccess(res, rows);
  } catch (err) {
    return next(err);
  }
}

async function listActiveStaff(req, res, next) {
  try {
    const rows = await query(
      `SELECT u.id, u.employee_code, u.full_name, u.email, u.phone, u.specialization, u.designation,
              (SELECT COUNT(*) FROM maintenance_assignments ma
               WHERE ma.staff_id = u.id AND ma.is_current = 1 AND ma.status IN ('Assigned', 'Accepted', 'In Progress')) AS active_tasks
       FROM users u
       INNER JOIN roles r ON r.id = u.role_id
       WHERE u.organization_id = ? AND r.name = 'staff' AND u.is_active = 1
       ORDER BY active_tasks ASC, u.full_name ASC`,
      [req.user.organizationId]
    );
    return sendSuccess(res, rows);
  } catch (err) {
    return next(err);
  }
}

async function getUserById(req, res, next) {
  try {
    const rows = await query(
      `SELECT u.id, u.employee_code, u.full_name, u.email, u.phone, u.department,
              u.designation, u.specialization, u.is_active, u.last_login_at, u.created_at,
              r.name AS role, r.display_name AS role_display
       FROM users u
       INNER JOIN roles r ON r.id = u.role_id
       WHERE u.id = ? AND u.organization_id = ?
       LIMIT 1`,
      [req.params.id, req.user.organizationId]
    );
    if (!rows.length) {
      return next(new AppError('User not found.', 404));
    }
    return sendSuccess(res, rows[0]);
  } catch (err) {
    return next(err);
  }
}

async function createUser(req, res, next) {
  try {
    const {
      fullName,
      email,
      password,
      role,
      employeeCode,
      phone,
      department,
      designation,
      specialization,
      isActive,
    } = req.body;

    const roleRows = await query('SELECT id, name FROM roles WHERE name = ? LIMIT 1', [role]);
    if (!roleRows.length) {
      return next(new AppError('Invalid role specified.', 400));
    }

    const prefix = role === 'admin' ? 'MX-ADM' : role === 'staff' ? 'MX-STF' : 'MX-USR';
    const finalCode = employeeCode ? employeeCode.trim().toUpperCase() : generateCode(prefix);
    const passwordHash = await bcrypt.hash(password, 12);

    const result = await query(
      `INSERT INTO users
       (organization_id, role_id, employee_code, full_name, email, password_hash, phone, department, designation, specialization, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.organizationId,
        roleRows[0].id,
        finalCode,
        fullName,
        email.toLowerCase(),
        passwordHash,
        phone || null,
        department || null,
        designation || null,
        specialization || null,
        isActive === undefined ? 1 : isActive ? 1 : 0,
      ]
    );

    await logActivity({
      userId: req.user.id,
      action: 'CREATE_USER',
      module: 'users',
      recordId: result.insertId,
      details: `Created ${role} user ${fullName} (${email.toLowerCase()})`,
      req,
    });

    const created = await query(
      `SELECT u.id, u.employee_code, u.full_name, u.email, u.phone, u.department,
              u.designation, u.specialization, u.is_active, u.created_at,
              r.name AS role, r.display_name AS role_display
       FROM users u INNER JOIN roles r ON r.id = u.role_id
       WHERE u.id = ?`,
      [result.insertId]
    );

    return sendSuccess(res, created[0], 'User created successfully.', 201);
  } catch (err) {
    return next(err);
  }
}

async function updateUser(req, res, next) {
  try {
    const { id } = req.params;
    const {
      fullName,
      email,
      password,
      role,
      employeeCode,
      phone,
      department,
      designation,
      specialization,
      isActive,
    } = req.body;

    const existing = await query(
      `SELECT u.id, r.name AS current_role
       FROM users u INNER JOIN roles r ON r.id = u.role_id
       WHERE u.id = ? AND u.organization_id = ? LIMIT 1`,
      [id, req.user.organizationId]
    );
    if (!existing.length) {
      return next(new AppError('User not found.', 404));
    }

    if (Number(id) === req.user.id && isActive === false) {
      return next(new AppError('You cannot deactivate your own administrator account.', 400));
    }
    if (Number(id) === req.user.id && role && role !== 'admin') {
      return next(new AppError('You cannot change your own administrator role.', 400));
    }

    const roleRows = await query('SELECT id FROM roles WHERE name = ? LIMIT 1', [
      role || existing[0].current_role,
    ]);
    if (!roleRows.length) {
      return next(new AppError('Invalid role specified.', 400));
    }

    const params = [
      roleRows[0].id,
      fullName,
      email.toLowerCase(),
      phone || null,
      department || null,
      designation || null,
      specialization || null,
    ];

    let sql = `
      UPDATE users
      SET role_id = ?, full_name = ?, email = ?, phone = ?, department = ?, designation = ?, specialization = ?
    `;

    if (employeeCode) {
      sql += ', employee_code = ?';
      params.push(employeeCode.trim().toUpperCase());
    }
    if (isActive !== undefined) {
      sql += ', is_active = ?';
      params.push(isActive ? 1 : 0);
    }
    if (password && password.trim().length > 0) {
      const hash = await bcrypt.hash(password, 12);
      sql += ', password_hash = ?';
      params.push(hash);
    }

    sql += ' WHERE id = ? AND organization_id = ?';
    params.push(id, req.user.organizationId);

    await query(sql, params);

    await logActivity({
      userId: req.user.id,
      action: 'UPDATE_USER',
      module: 'users',
      recordId: id,
      details: `Updated user #${id} (${fullName})`,
      req,
    });

    const updated = await query(
      `SELECT u.id, u.employee_code, u.full_name, u.email, u.phone, u.department,
              u.designation, u.specialization, u.is_active, u.created_at,
              r.name AS role, r.display_name AS role_display
       FROM users u INNER JOIN roles r ON r.id = u.role_id
       WHERE u.id = ?`,
      [id]
    );
    return sendSuccess(res, updated[0], 'User updated successfully.');
  } catch (err) {
    return next(err);
  }
}

async function toggleUserStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    if (Number(id) === req.user.id && !isActive) {
      return next(new AppError('You cannot deactivate your own currently signed-in account.', 400));
    }

    const result = await query(
      'UPDATE users SET is_active = ? WHERE id = ? AND organization_id = ?',
      [isActive ? 1 : 0, id, req.user.organizationId]
    );
    if (!result.affectedRows) {
      return next(new AppError('User not found.', 404));
    }

    await logActivity({
      userId: req.user.id,
      action: isActive ? 'ACTIVATE_USER' : 'DEACTIVATE_USER',
      module: 'users',
      recordId: id,
      details: `${isActive ? 'Activated' : 'Deactivated'} user #${id}`,
      req,
    });

    return sendSuccess(
      res,
      { id: Number(id), isActive: Boolean(isActive) },
      `User ${isActive ? 'activated' : 'deactivated'} successfully.`
    );
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listUsers,
  listActiveStaff,
  getUserById,
  createUser,
  updateUser,
  toggleUserStatus,
};
