const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const config = require('../config/env');

async function runSqlFile(connection, filePath) {
  const sql = fs.readFileSync(filePath, 'utf8');
  await connection.query(sql);
}

async function initDatabase() {
  const connConfig = {
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    multipleStatements: true,
  };
  if (config.db.ssl) {
    connConfig.ssl = { rejectUnauthorized: config.db.sslRejectUnauthorized };
  }
  const connection = await mysql.createConnection(connConfig);

  try {
    const schemaPath = path.resolve(process.cwd(), 'database/schema.sql');
    const seedPath = path.resolve(process.cwd(), 'database/seed.sql');

    console.log('Executing schema.sql...');
    await runSqlFile(connection, schemaPath);
    console.log('Schema initialized successfully.');

    if (!process.argv.includes('--schema-only') && fs.existsSync(seedPath)) {
      console.log('Executing seed.sql...');
      await runSqlFile(connection, seedPath);
      console.log('Seed data inserted successfully.');
    }
  } finally {
    await connection.end();
  }
}

initDatabase()
  .then(() => {
    console.log('Maintenix database setup complete.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('Database initialization failed:', err.message);
    process.exit(1);
  });
