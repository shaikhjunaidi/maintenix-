const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const config = require('../config/env');

async function runSqlFile(connection, filePath, targetDb) {
  let sql = fs.readFileSync(filePath, 'utf8');
  sql = sql
    .replace(/CREATE\s+DATABASE\s+IF\s+NOT\s+EXISTS\s+maintenix_db[\s\S]*?;/i, '')
    .replace(/USE\s+maintenix_db\s*;/gi, `USE \`${targetDb.replace(/`/g, '')}\`;`);
  await connection.query(sql);
}

async function initDatabase() {
  const targetDb = config.db.database || 'maintenix_db';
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
    try {
      await connection.query(
        `CREATE DATABASE IF NOT EXISTS \`${targetDb.replace(/`/g, '')}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
      );
    } catch (createErr) {
      // Managed cloud MySQL providers often pre-create the database (e.g. defaultdb) without CREATE privilege
      console.warn(`Skipping CREATE DATABASE (${createErr.message}); using existing "${targetDb}".`);
    }
    await connection.changeUser({ database: targetDb });

    const schemaPath = path.resolve(process.cwd(), 'database/schema.sql');
    const seedPath = path.resolve(process.cwd(), 'database/seed.sql');

    console.log(`Executing schema.sql on "${targetDb}"...`);
    await runSqlFile(connection, schemaPath, targetDb);
    console.log('Schema initialized successfully.');

    if (!process.argv.includes('--schema-only') && fs.existsSync(seedPath)) {
      console.log(`Executing seed.sql on "${targetDb}"...`);
      await runSqlFile(connection, seedPath, targetDb);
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
