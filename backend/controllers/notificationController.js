const { query } = require('../config/database');
const AppError = require('../utils/AppError');
const { sendSuccess } = require('../utils/helpers');

async function listNotifications(req, res, next) {
  try {
    const unreadOnly = req.query.unreadOnly === 'true';
    const sql = `
      SELECT n.*, mr.request_number, mr.status AS request_status
      FROM notifications n
      LEFT JOIN maintenance_requests mr ON mr.id = n.related_request_id
      WHERE n.user_id = ? ${unreadOnly ? 'AND n.is_read = 0' : ''}
      ORDER BY n.created_at DESC
      LIMIT 100
    `;
    const [notifications, countRows] = await Promise.all([
      query(sql, [req.user.id]),
      query('SELECT COUNT(*) AS unreadCount FROM notifications WHERE user_id = ? AND is_read = 0', [
        req.user.id,
      ]),
    ]);

    return sendSuccess(res, {
      notifications,
      unreadCount: countRows[0]?.unreadCount || 0,
    });
  } catch (err) {
    return next(err);
  }
}

async function markAsRead(req, res, next) {
  try {
    const result = await query(
      'UPDATE notifications SET is_read = 1, read_at = COALESCE(read_at, CURRENT_TIMESTAMP) WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    if (!result.affectedRows) {
      return next(new AppError('Notification not found.', 404));
    }
    return sendSuccess(res, null, 'Notification marked as read.');
  } catch (err) {
    return next(err);
  }
}

async function markAllAsRead(req, res, next) {
  try {
    await query(
      'UPDATE notifications SET is_read = 1, read_at = COALESCE(read_at, CURRENT_TIMESTAMP) WHERE user_id = ? AND is_read = 0',
      [req.user.id]
    );
    return sendSuccess(res, null, 'All notifications marked as read.');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listNotifications,
  markAsRead,
  markAllAsRead,
};
