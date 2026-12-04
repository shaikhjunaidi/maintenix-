document.addEventListener('DOMContentLoaded', async () => {
  const ctx = await window.MaintenixApp.init({
    allowedRoles: ['employee'],
    activeNav: 'dashboard',
    breadcrumb: ['Dashboard'],
  });
  if (!ctx) return;

  const { escapeHtml, formatDate, statusBadge, priorityBadge, renderIcons } = window.MaintenixUI;

  async function loadDashboard() {
    try {
      const res = await window.MaintenixAPI.get('/api/reports/dashboard');
      const { stats, recentRequests, recentUpdates } = res.data;

      document.getElementById('emp-stats-grid').innerHTML = `
        <div class="stat-card">
          <div>
            <div class="stat-label">Total Submitted</div>
            <div class="stat-value">${stats.totalRequests || 0}</div>
            <div class="stat-meta">All-time requests</div>
          </div>
          <div class="stat-icon blue"><i data-lucide="clipboard-list"></i></div>
        </div>
        <div class="stat-card">
          <div>
            <div class="stat-label">Pending / Assigned</div>
            <div class="stat-value">${stats.pendingRequests || 0}</div>
            <div class="stat-meta">Awaiting resolution</div>
          </div>
          <div class="stat-icon sky"><i data-lucide="clock"></i></div>
        </div>
        <div class="stat-card">
          <div>
            <div class="stat-label">In Progress</div>
            <div class="stat-value">${stats.inProgressRequests || 0}</div>
            <div class="stat-meta">Active repair work</div>
          </div>
          <div class="stat-icon amber"><i data-lucide="wrench"></i></div>
        </div>
        <div class="stat-card">
          <div>
            <div class="stat-label">Resolved &amp; Closed</div>
            <div class="stat-value">${stats.resolvedRequests || 0}</div>
            <div class="stat-meta">Completed requests</div>
          </div>
          <div class="stat-icon green"><i data-lucide="check-circle-2"></i></div>
        </div>
      `;

      const reqEl = document.getElementById('emp-recent-requests');
      if (!recentRequests.length) {
        reqEl.innerHTML = `<div class="empty-state"><h4>No requests submitted yet</h4><p>Submit a maintenance complaint to track it here.</p></div>`;
      } else {
        reqEl.innerHTML = `
          <table class="data-table">
            <thead>
              <tr><th>Request #</th><th>Issue</th><th>Facility</th><th>Priority</th><th>Status</th><th>Assigned To</th></tr>
            </thead>
            <tbody>
              ${recentRequests
                .map(
                  (r) => `
                <tr>
                  <td><button type="button" class="btn-ghost btn-sm view-req-btn" data-id="${r.id}"><span class="code-pill">${escapeHtml(r.request_number)}</span></button></td>
                  <td><strong>${escapeHtml(r.title)}</strong><div style="font-size:12px;color:var(--text-muted);">${escapeHtml(r.category_name)}</div></td>
                  <td>${escapeHtml(r.facility_name)}</td>
                  <td>${priorityBadge(r.priority)}</td>
                  <td>${statusBadge(r.status)}</td>
                  <td>${r.assigned_staff_name ? escapeHtml(r.assigned_staff_name) : '<span style="color:var(--text-muted);">Unassigned</span>'}</td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
        `;
      }

      const updEl = document.getElementById('emp-recent-updates');
      if (!recentUpdates.length) {
        updEl.innerHTML = `<div class="empty-state"><h4>No updates yet</h4><p>Status updates from staff and admins appear here.</p></div>`;
      } else {
        updEl.innerHTML = `
          <div class="timeline">
            ${recentUpdates
              .map(
                (u) => `
              <div class="timeline-item">
                <div class="timeline-meta">
                  <span class="code-pill">${escapeHtml(u.request_number)}</span> &bull; ${formatDate(u.created_at, true)}
                </div>
                ${u.new_status ? `<div style="margin-bottom:3px;">${statusBadge(u.new_status)}</div>` : ''}
                <p style="font-size:13px;color:var(--text-secondary);">${escapeHtml(u.note)}</p>
              </div>`
              )
              .join('')}
          </div>
        `;
      }

      document.querySelectorAll('.view-req-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          window.MaintenixRequestModal.open(btn.dataset.id, 'employee', loadDashboard);
        });
      });

      renderIcons();
    } catch (err) {
      window.MaintenixUI.toast(err.message, 'error');
    }
  }

  await loadDashboard();
});
