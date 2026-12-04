const { query } = require('../config/database');
const { getClientIp } = require('../utils/helpers');

/**
 * Record an entry in activity_logs. Accepts an optional DB connection for transactions.
 */
async function logActivity({ userId = null, action, module, recordId = null, details = null, req = null, connection = null }) {
  const sql = `
    INSERT INTO activity_logs (user_id, action, module, record_id, details, ip_address)
    VALUES (?, ?, ?, ?, ?, ?)
  `;
  const params = [
    userId,
    String(action).slice(0, 80),
    String(module).slice(0, 60),
    recordId !== null && recordId !== undefined ? String(recordId).slice(0, 60) : null,
    details ? String(details).slice(0, 500) : null,
    req ? getClientIp(req) : null,
  ];

  if (connection) {
    await connection.execute(sql, params);
  } else {
    await query(sql, params);
  }
}

module.exports = {
  logActivity,
};
