const crypto = require('crypto');

/**
 * Generate a readable unique business code with prefix + timestamp/random segment.
 */
function generateCode(prefix) {
  const now = new Date();
  const ym = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${ym}-${rand}`;
}

/**
 * Normalize pagination params with safe bounds.
 */
function getPagination(query = {}, defaultLimit = 20, maxLimit = 100) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || defaultLimit));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

/**
 * Compute next due date for preventive maintenance schedules.
 */
function calculateNextDueDate(baseDate, frequency, customIntervalDays = null) {
  const date = new Date(baseDate);
  if (Number.isNaN(date.getTime())) {
    throw new Error('Invalid base date for schedule calculation');
  }

  switch (frequency) {
    case 'Weekly':
      date.setUTCDate(date.getUTCDate() + 7);
      break;
    case 'Monthly':
      date.setUTCMonth(date.getUTCMonth() + 1);
      break;
    case 'Quarterly':
      date.setUTCMonth(date.getUTCMonth() + 3);
      break;
    case 'Half-yearly':
      date.setUTCMonth(date.getUTCMonth() + 6);
      break;
    case 'Yearly':
      date.setUTCFullYear(date.getUTCFullYear() + 1);
      break;
    case 'Custom': {
      const days = parseInt(customIntervalDays, 10) || 30;
      date.setUTCDate(date.getUTCDate() + Math.max(1, days));
      break;
    }
    default:
      date.setUTCMonth(date.getUTCMonth() + 1);
  }
  return date.toISOString().slice(0, 10);
}

/**
 * Escape a field safely for RFC 4180 CSV output and prevent formula injection.
 */
function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  let str = String(value);
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Extract clean client IP address for audit logs.
 */
function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim().slice(0, 45);
  }
  return (req.ip || req.socket?.remoteAddress || '').slice(0, 45);
}

/**
 * Standardized API success response helper.
 */
function sendSuccess(res, data = null, message = 'Success', statusCode = 200, meta = null) {
  const payload = { success: true, message, data };
  if (meta) payload.meta = meta;
  return res.status(statusCode).json(payload);
}

module.exports = {
  generateCode,
  getPagination,
  calculateNextDueDate,
  escapeCsvCell,
  getClientIp,
  sendSuccess,
};
