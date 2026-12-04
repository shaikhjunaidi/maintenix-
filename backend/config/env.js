const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  port: parseInt(process.env.PORT, 10) || 3000,
  appUrl: process.env.APP_URL || 'http://localhost:3000',
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT, 10) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'maintenix_db',
    connectionLimit: parseInt(process.env.DB_CONNECTION_LIMIT, 10) || 10,
    ssl: process.env.DB_SSL === 'true',
    sslRejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
  },
  session: {
    secret: process.env.SESSION_SECRET || 'maintenix-dev-secret-change-in-production',
    name: process.env.SESSION_NAME || 'maintenix.sid',
    maxAgeMs: parseInt(process.env.SESSION_MAX_AGE_MS, 10) || 8 * 60 * 60 * 1000,
  },
  upload: {
    maxSizeBytes: (parseInt(process.env.MAX_UPLOAD_SIZE_MB, 10) || 5) * 1024 * 1024,
    dir: path.resolve(process.cwd(), process.env.UPLOAD_DIR || 'backend/uploads'),
  },
};

module.exports = config;
