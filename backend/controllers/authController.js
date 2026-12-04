const bcrypt = require('bcrypt');
const config = require('../config/env');
const { query } = require('../config/database');
const AppError = require('../utils/AppError');
const { sendSuccess } = require('../utils/helpers');
const { ensureCsrfToken } = require('../middleware/csrf');
const { logActivity } = require('../services/auditService');

async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const rows = await query(
      `SELECT u.id, u.organization_id, u.employee_code, u.full_name, u.email,
              u.password_hash, u.phone, u.department, u.designation, u.specialization,
              u.is_active, r.name AS role, r.display_name AS role_display,
              o.name AS organization_name, o.type AS organization_type
       FROM users u
       INNER JOIN roles r ON r.id = u.role_id
       INNER JOIN organizations o ON o.id = u.organization_id
       WHERE u.email = ?
       LIMIT 1`,
      [email]
    );

    if (!rows.length) {
      return next(new AppError('Invalid email or password.', 401));
    }

    const user = rows[0];
    const passwordMatches = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatches) {
      return next(new AppError('Invalid email or password.', 401));
    }

    if (!user.is_active) {
      return next(new AppError('This account is inactive. Please contact your administrator.', 403));
    }

    req.session.regenerate(async (err) => {
      if (err) {
        return next(new AppError('Failed to create login session.', 500));
      }

      req.session.userId = user.id;
      req.session.organizationId = user.organization_id;
      req.session.role = user.role;
      const csrfToken = ensureCsrfToken(req);

      try {
        await query('UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?', [user.id]);
        await logActivity({
          userId: user.id,
          action: 'LOGIN',
          module: 'auth',
          recordId: user.id,
          details: `${user.full_name} (${user.role}) signed in`,
          req,
        });
      } catch (logErr) {
        console.error('Post-login logging error:', logErr.message);
      }

      req.session.save((saveErr) => {
        if (saveErr) {
          return next(new AppError('Failed to persist session.', 500));
        }
        return sendSuccess(
          res,
          {
            user: {
              id: user.id,
              organizationId: user.organization_id,
              organizationName: user.organization_name,
              organizationType: user.organization_type,
              employeeCode: user.employee_code,
              fullName: user.full_name,
              email: user.email,
              phone: user.phone,
              department: user.department,
              designation: user.designation,
              specialization: user.specialization,
              role: user.role,
              roleDisplay: user.role_display,
            },
            csrfToken,
          },
          'Signed in successfully.'
        );
      });
    });
  } catch (err) {
    return next(err);
  }
}

async function logout(req, res, next) {
  try {
    const userId = req.session?.userId || null;
    if (userId) {
      await logActivity({
        userId,
        action: 'LOGOUT',
        module: 'auth',
        recordId: userId,
        details: 'User signed out',
        req,
      }).catch(() => {});
    }

    req.session.destroy((err) => {
      if (err) {
        return next(new AppError('Failed to terminate session.', 500));
      }
      res.clearCookie(config.session.name);
      return sendSuccess(res, null, 'Signed out successfully.');
    });
  } catch (err) {
    return next(err);
  }
}

async function getMe(req, res, next) {
  try {
    const [orgRows, unreadRows] = await Promise.all([
      query(
        'SELECT id, name, type, logo_path, phone, email FROM organizations WHERE id = ? LIMIT 1',
        [req.user.organizationId]
      ),
      query('SELECT COUNT(*) AS unreadCount FROM notifications WHERE user_id = ? AND is_read = 0', [
        req.user.id,
      ]),
    ]);

    const csrfToken = ensureCsrfToken(req);

    return sendSuccess(res, {
      user: req.user,
      organization: orgRows[0] || null,
      unreadNotifications: unreadRows[0]?.unreadCount || 0,
      csrfToken,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    const { fullName, phone, department, designation, specialization } = req.body;

    await query(
      `UPDATE users
       SET full_name = ?, phone = ?, department = ?, designation = ?, specialization = ?
       WHERE id = ?`,
      [fullName, phone || null, department || null, designation || null, specialization || null, req.user.id]
    );

    await logActivity({
      userId: req.user.id,
      action: 'UPDATE_PROFILE',
      module: 'auth',
      recordId: req.user.id,
      details: 'Updated personal profile information',
      req,
    });

    const updated = await query(
      `SELECT u.id, u.organization_id, u.employee_code, u.full_name, u.email,
              u.phone, u.department, u.designation, u.specialization, u.is_active,
              r.name AS role, r.display_name AS role_display
       FROM users u
       INNER JOIN roles r ON r.id = u.role_id
       WHERE u.id = ? LIMIT 1`,
      [req.user.id]
    );

    return sendSuccess(res, { user: updated[0] }, 'Profile updated successfully.');
  } catch (err) {
    return next(err);
  }
}

async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;

    const rows = await query('SELECT password_hash FROM users WHERE id = ? LIMIT 1', [req.user.id]);
    if (!rows.length) {
      return next(new AppError('User account not found.', 404));
    }

    const matches = await bcrypt.compare(currentPassword, rows[0].password_hash);
    if (!matches) {
      return next(new AppError('Current password is incorrect.', 400));
    }

    const samePassword = await bcrypt.compare(newPassword, rows[0].password_hash);
    if (samePassword) {
      return next(new AppError('New password must be different from your current password.', 400));
    }

    const newHash = await bcrypt.hash(newPassword, 12);
    await query('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, req.user.id]);

    await logActivity({
      userId: req.user.id,
      action: 'CHANGE_PASSWORD',
      module: 'auth',
      recordId: req.user.id,
      details: 'Changed account password',
      req,
    });

    return sendSuccess(res, null, 'Password updated successfully.');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  login,
  logout,
  getMe,
  updateProfile,
  changePassword,
};
