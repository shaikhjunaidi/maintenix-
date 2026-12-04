const { query } = require('../config/database');

/**
 * Create a single notification record. Supports optional transaction connection.
 */
async function createNotification({
  userId,
  relatedRequestId = null,
  relatedPmId = null,
  title,
  message,
  type = 'system',
  connection = null,
}) {
  const sql = `
    INSERT INTO notifications (user_id, related_request_id, related_pm_id, title, message, type)
    VALUES (?, ?, ?, ?, ?, ?)
  `;
  const params = [
    userId,
    relatedRequestId,
    relatedPmId,
    String(title).slice(0, 160),
    String(message).slice(0, 500),
    type,
  ];

  if (connection) {
    await connection.execute(sql, params);
  } else {
    await query(sql, params);
  }
}

/**
 * Notify all active administrators in an organization.
 */
async function notifyAdmins({
  organizationId,
  relatedRequestId = null,
  relatedPmId = null,
  title,
  message,
  type = 'request',
  excludeUserId = null,
  connection = null,
}) {
  const exec = connection ? connection.execute.bind(connection) : async (s, p) => [await query(s, p)];
  const [admins] = await exec(
    `SELECT u.id
     FROM users u
     INNER JOIN roles r ON r.id = u.role_id
     WHERE u.organization_id = ? AND r.name = 'admin' AND u.is_active = 1`,
    [organizationId]
  );

  for (const admin of admins) {
    if (excludeUserId && admin.id === excludeUserId) continue;
    await createNotification({
      userId: admin.id,
      relatedRequestId,
      relatedPmId,
      title,
      message,
      type,
      connection,
    });
  }
}

module.exports = {
  createNotification,
  notifyAdmins,
};
