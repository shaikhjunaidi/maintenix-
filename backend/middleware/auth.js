const { query } = require('../config/database');
const AppError = require('../utils/AppError');

/**
 * Ensure request has an authenticated, active session user.
 */
async function requireAuth(req, res, next) {
  try {
    if (!req.session || !req.session.userId) {
      return next(new AppError('Authentication required. Please sign in.', 401));
    }

    const rows = await query(
      `SELECT u.id, u.organization_id, u.employee_code, u.full_name, u.email,
              u.phone, u.department, u.designation, u.specialization, u.is_active,
              r.name AS role, r.display_name AS role_display
       FROM users u
       INNER JOIN roles r ON r.id = u.role_id
       WHERE u.id = ?
       LIMIT 1`,
      [req.session.userId]
    );

    if (!rows.length) {
      req.session.destroy(() => {});
      return next(new AppError('Session user no longer exists.', 401));
    }

    const user = rows[0];
    if (!user.is_active) {
      req.session.destroy(() => {});
      return next(new AppError('Your account has been deactivated. Contact your administrator.', 403));
    }

    req.user = {
      id: user.id,
      organizationId: user.organization_id,
      employeeCode: user.employee_code,
      fullName: user.full_name,
      email: user.email,
      phone: user.phone,
      department: user.department,
      designation: user.designation,
      specialization: user.specialization,
      role: user.role,
      roleDisplay: user.role_display,
      isActive: Boolean(user.is_active),
    };

    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Authorize access only for the specified role names ('admin', 'employee', 'staff').
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to perform this action.', 403));
    }
    return next();
  };
}

module.exports = {
  requireAuth,
  requireRole,
};
