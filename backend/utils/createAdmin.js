const readline = require('readline');
const bcrypt = require('bcrypt');
const { pool } = require('../config/database');

function ask(rl, question) {
  return new Promise((resolve) => rl.question(question, (ans) => resolve(ans.trim())));
}

async function run() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const fullName = (await ask(rl, 'Administrator Full Name: ')) || 'System Administrator';
    const email = await ask(rl, 'Administrator Email: ');
    const password = await ask(rl, 'Administrator Password (min 8 chars): ');
    const orgName = (await ask(rl, 'Organization Name [Horizon Institute]: ')) || 'Horizon Institute';

    if (!email || !password || password.length < 8) {
      throw new Error('Valid email and password (minimum 8 characters) are required.');
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [orgs] = await conn.execute('SELECT id FROM organizations LIMIT 1');
      let orgId;
      if (orgs.length) {
        orgId = orgs[0].id;
      } else {
        const [orgRes] = await conn.execute(
          'INSERT INTO organizations (name, type) VALUES (?, ?)',
          [orgName, 'College']
        );
        orgId = orgRes.insertId;
      }

      await conn.execute(
        `INSERT IGNORE INTO roles (id, name, display_name, description) VALUES
          (1, 'admin', 'Administrator', 'Full system administration access'),
          (2, 'employee', 'Employee / Student', 'Submit and track maintenance requests'),
          (3, 'staff', 'Maintenance Staff', 'Execute and update assigned maintenance tasks')`
      );

      const [roles] = await conn.execute("SELECT id FROM roles WHERE name = 'admin' LIMIT 1");
      const roleId = roles[0].id;
      const hash = await bcrypt.hash(password, 12);
      const code = `MX-ADM-${Date.now().toString().slice(-4)}`;

      await conn.execute(
        `INSERT INTO users (organization_id, role_id, employee_code, full_name, email, password_hash, designation, is_active)
         VALUES (?, ?, ?, ?, ?, ?, 'System Administrator', 1)`,
        [orgId, roleId, code, fullName, email.toLowerCase(), hash]
      );

      await conn.commit();
      console.log(`Administrator created successfully (${email.toLowerCase()}).`);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } finally {
    rl.close();
    await pool.end();
  }
}

run().catch((err) => {
  console.error('Failed to create administrator:', err.message);
  process.exit(1);
});
