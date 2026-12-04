document.addEventListener('DOMContentLoaded', async () => {
  const ctx = await window.MaintenixApp.init({
    allowedRoles: ['staff'],
    activeNav: 'dashboard',
    breadcrumb: ['Dashboard'],
  });
  if (!ctx) return;

  const { escapeHtml, formatDate, statusBadge, priorityBadge, toast, renderIcons } = window.MaintenixUI;

  async function loadDashboard() {
    try {
      const res = await window.MaintenixAPI.get('/api/reports/dashboard');
      const { stats, recentTasks, upcomingPm } = res.data;

      document.getElementById('staff-stats-grid').innerHTML = `
        <div class="stat-card">
          <div>
            <div class="stat-label">Total Assigned</div>
            <div class="stat-value">${stats.totalAssigned || 0}</div>
            <div class="stat-meta">Current workload</div>
          </div>
          <div class="stat-icon blue"><i data-lucide="clipboard-list"></i></div>
        </div>
        <div class="stat-card">
          <div>
            <div class="stat-label">Pending Acceptance</div>
            <div class="stat-value">${stats.pendingTasks || 0}</div>
            <div class="stat-meta">Ready to start</div>
          </div>
          <div class="stat-icon sky"><i data-lucide="clock"></i></div>
        </div>
        <div class="stat-card">
          <div>
            <div class="stat-label">In Progress</div>
            <div class="stat-value">${stats.inProgressTasks || 0}</div>
            <div class="stat-meta">Active repairs</div>
          </div>
          <div class="stat-icon amber"><i data-lucide="hammer"></i></div>
        </div>
        <div class="stat-card">
          <div>
            <div class="stat-label">Completed</div>
            <div class="stat-value">${stats.completedTasks || 0}</div>
            <div class="stat-meta">Resolved &amp; closed</div>
          </div>
          <div class="stat-icon green"><i data-lucide="check-circle-2"></i></div>
        </div>
        <div class="stat-card">
          <div>
            <div class="stat-label">Overdue Tasks</div>
            <div class="stat-value">${stats.overdueTasks || 0}</div>
            <div class="stat-meta">Past deadline</div>
          </div>
          <div class="stat-icon red"><i data-lucide="alert-triangle"></i></div>
        </div>
      `;

      const tasksEl = document.getElementById('staff-recent-tasks');
      if (!recentTasks.length) {
        tasksEl.innerHTML = `<div class="empty-state"><h4>No active tasks</h4><p>You have no pending or in-progress assignments.</p></div>`;
      } else {
        tasksEl.innerHTML = `
          <table class="data-table">
            <thead>
              <tr><th>Request #</th><th>Task</th><th>Facility</th><th>Priority</th><th>Status</th><th>Deadline</th></tr>
            </thead>
            <tbody>
              ${recentTasks
                .map(
                  (t) => `
                <tr>
                  <td><button type="button" class="btn-ghost btn-sm view-req-btn" data-id="${t.id}"><span class="code-pill">${escapeHtml(t.request_number)}</span></button></td>
                  <td><strong>${escapeHtml(t.title)}</strong><div style="font-size:12px;color:var(--text-muted);">${escapeHtml(t.category_name)}</div></td>
                  <td>${escapeHtml(t.facility_name)}</td>
                  <td>${priorityBadge(t.priority)}</td>
                  <td>${statusBadge(t.status)}</td>
                  <td>${formatDate(t.deadline, true)}</td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
        `;
      }

      const pmEl = document.getElementById('staff-upcoming-pm');
      if (!upcomingPm.length) {
        pmEl.innerHTML = `<div class="empty-state"><h4>No upcoming schedules</h4></div>`;
      } else {
        pmEl.innerHTML = `
          <div style="display:flex;flex-direction:column;gap:10px;">
            ${upcomingPm
              .map(
                (p) => `
              <div style="padding:10px 12px;border:1px solid var(--border-color);border-radius:8px;background:${
                p.is_overdue ? 'var(--danger-soft)' : 'var(--bg-muted)'
              };">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <span class="code-pill">${escapeHtml(p.schedule_code)}</span>
                  ${p.is_overdue ? '<span class="badge badge-critical">Overdue</span>' : `<span class="badge badge-approved">${escapeHtml(p.frequency)}</span>`}
                </div>
                <div style="font-weight:600;margin-top:5px;">${escapeHtml(p.title)}</div>
                <div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">
                  ${escapeHtml(p.facility_name || p.asset_name || 'General')} &bull; Due: ${formatDate(p.next_due_date)}
                </div>
              </div>`
              )
              .join('')}
          </div>
        `;
      }

      tasksEl.querySelectorAll('.view-req-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          window.MaintenixRequestModal.open(btn.dataset.id, 'staff', loadDashboard);
        });
      });

      renderIcons();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  await loadDashboard();
});
