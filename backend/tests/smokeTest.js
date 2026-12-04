const assert = require('assert');
const http = require('http');
const app = require('../app');
const { pool } = require('../config/database');

function makeRequest(port, method, path, { cookie = '', csrf = '', body = null, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const isBuffer = Buffer.isBuffer(body);
    const data = body === null ? null : isBuffer ? body : JSON.stringify(body);
    const reqHeaders = { ...headers };
    if (cookie) reqHeaders.Cookie = cookie;
    if (csrf) reqHeaders['X-CSRF-Token'] = csrf;
    if (data && !reqHeaders['Content-Type']) {
      reqHeaders['Content-Type'] = 'application/json';
      reqHeaders['Content-Length'] = Buffer.byteLength(data);
    }

    const req = http.request({ hostname: '127.0.0.1', port, path, method, headers: reqHeaders }, (res) => {
      let raw = '';
      res.on('data', (chunk) => (raw += chunk));
      res.on('end', () => {
        let json = null;
        try {
          json = JSON.parse(raw);
        } catch (_) {}
        const setCookie = res.headers['set-cookie']?.[0]?.split(';')[0] || '';
        resolve({ status: res.statusCode, headers: res.headers, setCookie, body: json || raw });
      });
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function runTests() {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address();

  try {
    // 1. Health & unauthenticated protection
    const health = await makeRequest(port, 'GET', '/api/health');
    assert.strictEqual(health.status, 200, 'Health check should return 200');
    assert.strictEqual(health.body.database, 'connected', 'Database should be connected');

    const unauth = await makeRequest(port, 'GET', '/api/facilities');
    assert.strictEqual(unauth.status, 401, 'Unauthenticated request must return 401');

    // 2. Login as Admin, Employee, Staff
    const adminLogin = await makeRequest(port, 'POST', '/api/auth/login', {
      body: { email: 'admin@maintenix.local', password: 'Admin@123' },
    });
    assert.strictEqual(adminLogin.status, 200, 'Admin login should succeed');
    const adminCookie = adminLogin.setCookie;
    const adminCsrf = adminLogin.body.data.csrfToken;
    assert(adminCookie && adminCsrf, 'Admin session cookie and CSRF token expected');

    const empLogin = await makeRequest(port, 'POST', '/api/auth/login', {
      body: { email: 'ananya.sharma@maintenix.local', password: 'User@123' },
    });
    assert.strictEqual(empLogin.status, 200, 'Employee login should succeed');
    const empCookie = empLogin.setCookie;
    const empCsrf = empLogin.body.data.csrfToken;

    const staffLogin = await makeRequest(port, 'POST', '/api/auth/login', {
      body: { email: 'vikram.patel@maintenix.local', password: 'Staff@123' },
    });
    assert.strictEqual(staffLogin.status, 200, 'Staff login should succeed');
    const staffCookie = staffLogin.setCookie;
    const staffCsrf = staffLogin.body.data.csrfToken;

    // 3. Role-based authorization checks
    const empForbiddenUsers = await makeRequest(port, 'GET', '/api/users', { cookie: empCookie });
    assert.strictEqual(empForbiddenUsers.status, 403, 'Employee cannot list users');

    const staffForbiddenLogs = await makeRequest(port, 'GET', '/api/reports/activity-logs', {
      cookie: staffCookie,
    });
    assert.strictEqual(staffForbiddenLogs.status, 403, 'Staff cannot access activity logs');

    // 4. CSRF check
    const noCsrf = await makeRequest(port, 'POST', '/api/facilities', {
      cookie: adminCookie,
      body: { name: 'Test Room', facilityType: 'Classroom', building: 'Block C', floor: '1st' },
    });
    assert.strictEqual(noCsrf.status, 403, 'Missing CSRF token must be rejected');

    // 5. Facility & Asset CRUD
    const createFac = await makeRequest(port, 'POST', '/api/facilities', {
      cookie: adminCookie,
      csrf: adminCsrf,
      body: { name: 'Smoke Test Lab', facilityType: 'Computer Laboratory', building: 'Block T', floor: '1st Floor' },
    });
    assert.strictEqual(createFac.status, 201, 'Admin should create facility');
    const facId = createFac.body.data.id;

    const createAst = await makeRequest(port, 'POST', '/api/assets', {
      cookie: adminCookie,
      csrf: adminCsrf,
      body: { name: 'Smoke Test UPS', facilityId: facId, categoryId: 5, assetCondition: 'Excellent', status: 'Active' },
    });
    assert.strictEqual(createAst.status, 201, 'Admin should register asset');
    const astId = createAst.body.data.id;

    // 6. Full End-to-End Request Lifecycle: Employee submits -> Admin approves & assigns -> Staff starts & resolves -> Admin closes
    const submitReq = await makeRequest(port, 'POST', '/api/maintenance', {
      cookie: empCookie,
      csrf: empCsrf,
      body: {
        title: 'Smoke Test UPS alarm beeping',
        categoryId: 1,
        facilityId: facId,
        assetId: astId,
        priority: 'High',
        description: 'Automated smoke test complaint verifying full workflow.',
      },
    });
    assert.strictEqual(submitReq.status, 201, 'Employee should submit maintenance request');
    const reqId = submitReq.body.data.id;

    const approveReq = await makeRequest(port, 'PATCH', `/api/maintenance/${reqId}/status`, {
      cookie: adminCookie,
      csrf: adminCsrf,
      body: { status: 'Approved', note: 'Approved by smoke test' },
    });
    assert.strictEqual(approveReq.status, 200, 'Admin should approve request');

    const assignTask = await makeRequest(port, 'POST', '/api/assignments', {
      cookie: adminCookie,
      csrf: adminCsrf,
      body: { requestId: reqId, staffId: 4, instructions: 'Inspect UPS battery' },
    });
    assert.strictEqual(assignTask.status, 201, 'Admin should assign task to active staff');

    const startTask = await makeRequest(port, 'PATCH', `/api/maintenance/${reqId}/status`, {
      cookie: staffCookie,
      csrf: staffCsrf,
      body: { status: 'In Progress', note: 'Started diagnostics' },
    });
    assert.strictEqual(startTask.status, 200, 'Assigned staff should start task');

    const resolveTask = await makeRequest(port, 'PATCH', `/api/maintenance/${reqId}/status`, {
      cookie: staffCookie,
      csrf: staffCsrf,
      body: { status: 'Resolved', resolutionSummary: 'Reset battery breaker and verified load.' },
    });
    assert.strictEqual(resolveTask.status, 200, 'Assigned staff should resolve task');

    const closeTask = await makeRequest(port, 'PATCH', `/api/maintenance/${reqId}/status`, {
      cookie: adminCookie,
      csrf: adminCsrf,
      body: { status: 'Closed', note: 'Verified by admin' },
    });
    assert.strictEqual(closeTask.status, 200, 'Admin should verify and close request');

    // 7. Reports & CSV export
    const dashAdmin = await makeRequest(port, 'GET', '/api/reports/dashboard', { cookie: adminCookie });
    assert.strictEqual(dashAdmin.status, 200, 'Admin dashboard stats should return 200');
    assert(dashAdmin.body.data.stats.totalRequests >= 7, 'Dashboard counts should reflect real DB records');

    const csvExport = await makeRequest(port, 'GET', '/api/reports/maintenance?format=csv', { cookie: adminCookie });
    assert.strictEqual(csvExport.status, 200, 'CSV report export should return 200');
    assert(String(csvExport.body).includes('Request No,Title'), 'CSV header expected');

    // 8. Safe deletion check (facility with asset & request must return 409)
    const delFac = await makeRequest(port, 'DELETE', `/api/facilities/${facId}`, {
      cookie: adminCookie,
      csrf: adminCsrf,
    });
    assert.strictEqual(delFac.status, 409, 'Deleting facility with linked asset/request must return 409');

    // 9. Preventive maintenance cycle completion
    const completePm = await makeRequest(port, 'POST', '/api/preventive-maintenance/1/complete', {
      cookie: staffCookie,
      csrf: staffCsrf,
      body: { completionNotes: 'Verified UPS load and thermal readings.' },
    });
    assert.strictEqual(completePm.status, 200, 'Assigned staff should complete preventive cycle');

    // 10. Notifications list & mark read
    const notifList = await makeRequest(port, 'GET', '/api/notifications', { cookie: empCookie });
    assert.strictEqual(notifList.status, 200, 'Notifications list should return 200');
    assert(notifList.body.data.notifications.length > 0, 'Employee should have notifications');

    // 11. Multipart image upload (valid PNG + spoofed PNG rejection)
    const boundary = '----MaintenixTestBoundary789';
    const validPng = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
      'hex'
    );
    const buildMultipart = (fileBuf, filename) =>
      Buffer.concat([
        Buffer.from(
          `--${boundary}\r\nContent-Disposition: form-data; name="title"\r\n\r\nUpload Test Issue\r\n` +
            `--${boundary}\r\nContent-Disposition: form-data; name="categoryId"\r\n\r\n1\r\n` +
            `--${boundary}\r\nContent-Disposition: form-data; name="facilityId"\r\n\r\n${facId}\r\n` +
            `--${boundary}\r\nContent-Disposition: form-data; name="priority"\r\n\r\nMedium\r\n` +
            `--${boundary}\r\nContent-Disposition: form-data; name="description"\r\n\r\nTesting valid and spoofed image uploads.\r\n` +
            `--${boundary}\r\nContent-Disposition: form-data; name="attachment"; filename="${filename}"\r\nContent-Type: image/png\r\n\r\n`
        ),
        fileBuf,
        Buffer.from(`\r\n--${boundary}--\r\n`),
      ]);

    const validUploadBody = buildMultipart(validPng, 'test.png');
    const uploadOk = await makeRequest(port, 'POST', '/api/maintenance', {
      cookie: empCookie,
      csrf: empCsrf,
      body: validUploadBody,
      headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': validUploadBody.length,
      },
    });
    assert.strictEqual(uploadOk.status, 201, 'Valid PNG upload should succeed');
    const uploadedFile = uploadOk.body.data.attachment_path;
    assert(uploadedFile, 'Attachment path should be saved');

    const viewImgOk = await makeRequest(port, 'GET', `/api/uploads/${uploadedFile}`, { cookie: empCookie });
    assert.strictEqual(viewImgOk.status, 200, 'Requester should view own uploaded image');

    const viewImgForbidden = await makeRequest(port, 'GET', `/api/uploads/${uploadedFile}`, {
      cookie: staffCookie,
    });
    assert.strictEqual(viewImgForbidden.status, 403, 'Unassigned staff must not view image');

    const spoofedBody = buildMultipart(Buffer.from('MZ_FAKE_EXE_PAYLOAD'), 'spoof.png');
    const uploadSpoof = await makeRequest(port, 'POST', '/api/maintenance', {
      cookie: empCookie,
      csrf: empCsrf,
      body: spoofedBody,
      headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': spoofedBody.length,
      },
    });
    assert.strictEqual(uploadSpoof.status, 400, 'Spoofed non-image payload must be rejected');

    // 12. Frontend & vendor assets served cleanly
    const [loginPage, chartVendor, lucideVendor] = await Promise.all([
      makeRequest(port, 'GET', '/index.html'),
      makeRequest(port, 'GET', '/assets/vendor/chart.umd.min.js'),
      makeRequest(port, 'GET', '/assets/vendor/lucide.min.js'),
    ]);
    assert.strictEqual(loginPage.status, 200, 'Login HTML should be served');
    assert.strictEqual(chartVendor.status, 200, 'Chart.js vendor bundle should be served');
    assert.strictEqual(lucideVendor.status, 200, 'Lucide vendor bundle should be served');

    // 13. Logout
    const logoutRes = await makeRequest(port, 'POST', '/api/auth/logout', { cookie: empCookie, csrf: empCsrf });
    assert.strictEqual(logoutRes.status, 200, 'Logout should succeed');

    console.log('ALL API SMOKE TESTS PASSED SUCCESSFULLY.');
  } finally {
    server.close();
    if (app.locals.sessionStore) {
      await app.locals.sessionStore.onReady().catch(() => {});
      await app.locals.sessionStore.close().catch(() => {});
    }
    await pool.end();
  }
}

runTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Smoke test failed:', err);
    process.exit(1);
  });
