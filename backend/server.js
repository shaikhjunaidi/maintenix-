const app = require('./app');
const config = require('./config/env');
const { testConnection, pool } = require('./config/database');

async function startServer() {
  try {
    await testConnection();
    console.log(`Connected to MySQL database "${config.db.database}" at ${config.db.host}:${config.db.port}`);
  } catch (err) {
    console.error('Warning: Could not verify MySQL connection on startup:', err.message);
    console.error('Ensure MySQL is running and .env credentials match your database setup.');
  }

  const server = app.listen(config.port, () => {
    console.log(`Maintenix server running at ${config.appUrl} (${config.nodeEnv})`);
  });

  const shutdown = async () => {
    console.log('Shutting down Maintenix server...');
    server.close(async () => {
      if (app.locals.sessionStore) {
        await app.locals.sessionStore.onReady().catch(() => {});
        await app.locals.sessionStore.close().catch(() => {});
      }
      await pool.end().catch(() => {});
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer();
