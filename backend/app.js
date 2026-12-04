const path = require('path');
const express = require('express');
const session = require('express-session');
const MySQLStoreFactory = require('express-mysql-session');
const helmet = require('helmet');

const config = require('./config/env');
const { pool } = require('./config/database');
const { verifyCsrf } = require('./middleware/csrf');
const { apiLimiter } = require('./middleware/rateLimiter');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const organizationRoutes = require('./routes/organizationRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const userRoutes = require('./routes/userRoutes');
const facilityRoutes = require('./routes/facilityRoutes');
const assetRoutes = require('./routes/assetRoutes');
const maintenanceRoutes = require('./routes/maintenanceRoutes');
const assignmentRoutes = require('./routes/assignmentRoutes');
const preventiveRoutes = require('./routes/preventiveRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const reportRoutes = require('./routes/reportRoutes');
const uploadRoutes = require('./routes/uploadRoutes');

const app = express();

// Trust first reverse proxy (required for Render HTTPS session cookies & rate limiting)
app.set('trust proxy', 1);

// Security headers via Helmet
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'self'"],
      },
    },
  })
);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// MySQL-backed Session Store
const MySQLStore = MySQLStoreFactory(session);
const sessionStore = new MySQLStore(
  {
    clearExpired: true,
    checkExpirationInterval: 15 * 60 * 1000,
    expiration: config.session.maxAgeMs,
    createDatabaseTable: false,
  },
  pool
);
app.locals.sessionStore = sessionStore;

app.use(
  session({
    key: config.session.name,
    secret: config.session.secret,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.isProduction,
      maxAge: config.session.maxAgeMs,
    },
  })
);

// Rate limiting & CSRF protection on API routes
app.use('/api', apiLimiter, verifyCsrf);

// Health check
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    return res.json({ success: true, status: 'ok', database: 'connected' });
  } catch (err) {
    return res.status(503).json({ success: false, status: 'degraded', database: 'disconnected' });
  }
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/organization', organizationRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/users', userRoutes);
app.use('/api/facilities', facilityRoutes);
app.use('/api/assets', assetRoutes);
app.use('/api/maintenance', maintenanceRoutes);
app.use('/api/assignments', assignmentRoutes);
app.use('/api/preventive-maintenance', preventiveRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/uploads', uploadRoutes);

// Serve local frontend vendor libraries cleanly from node_modules
app.get('/assets/vendor/chart.umd.min.js', (req, res) => {
  res.sendFile(path.resolve(process.cwd(), 'node_modules/chart.js/dist/chart.umd.min.js'));
});
app.get('/assets/vendor/lucide.min.js', (req, res) => {
  res.sendFile(path.resolve(process.cwd(), 'node_modules/lucide/dist/umd/lucide.min.js'));
});

// Serve static frontend files
const frontendDir = path.resolve(process.cwd(), 'frontend');
app.use(express.static(frontendDir));

app.get('/', (req, res) => {
  res.sendFile(path.join(frontendDir, 'index.html'));
});

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
