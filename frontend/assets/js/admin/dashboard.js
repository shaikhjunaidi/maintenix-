document.addEventListener('DOMContentLoaded', async () => {
  const ctx = await window.MaintenixApp.init({
    allowedRoles: ['admin'],
    activeNav: 'dashboard',
    breadcrumb: ['Dashboard'],
  });
  if (!ctx) return;

  const { escapeHtml, formatDate, statusBadge, priorityBadge, toast, renderIcons } = window.MaintenixUI;
  let trendsChart = null;
  let categoryChart = null;

  async function loadDashboard() {
    try {
      const res = await window.MaintenixAPI.get('/api/reports/dashboard');
      const { stats, categoryStats, monthlyTrends, recentRequests, recentActivities, pmAlerts } = res.data;

      document.getElementById('admin-stats-grid').innerHTML = `
        <div class="stat-card">
          <div><div class="stat-label">Total Requests</div><div class="stat-value">${stats.totalRequests || 0}</div><div class="stat-meta">All recorded tickets</div></div>
          <div class="stat-icon blue"><i data-lucide="clipboard-list"></i></div>
        </div>
        <div class="stat-card">
          <div><div class="stat-label">Pending Approval</div><div class="stat-value">${stats.pendingRequests || 0}</div><div class="stat-meta">Submitted / Approved / Reopened</div></div>
          <div class="stat-icon sky"><i data-lucide="inbox"></i></div>
        </div>
        <div class="stat-card">
          <div><div class="stat-label">Assigned</div><div class="stat-value">${stats.assignedRequests || 0}</div><div class="stat-meta">Awaiting technician start</div></div>
          <div class="stat-icon blue"><i data-lucide="user-check"></i></div>
        </div>
        <div class="stat-card">
          <div><div class="stat-label">In Progress</div><div class="stat-value">${stats.inProgressRequests || 0}</div><div class="stat-meta">Active repair work</div></div>
          <div class="stat-icon amber"><i data-lucide="wrench"></i></div>
        </div>
        <div class="stat-card">
          <div><div class="stat-label">Completed</div><div class="stat-value">${stats.completedRequests || 0}</div><div class="stat-meta">Resolved &amp; Closed</div></div>
          <div class="stat-icon green"><i data-lucide="check-circle-2"></i></div>
        </div>
        <div class="stat-card">
          <div><div class="stat-label">Facilities</div><div class="stat-value">${stats.totalFacilities || 0}</div><div class="stat-meta">Registered spaces</div></div>
          <div class="stat-icon slate"><i data-lucide="map-pin"></i></div>
        </div>
        <div class="stat-card">
          <div><div class="stat-label">Assets</div><div class="stat-value">${stats.totalAssets || 0}</div><div class="stat-meta">Tracked equipment</div></div>
          <div class="stat-icon slate"><i data-lucide="cpu"></i></div>
        </div>
        <div class="stat-card">
          <div><div class="stat-label">Maintenance Staff</div><div class="stat-value">${stats.totalStaff || 0}</div><div class="stat-meta">Active technicians</div></div>
          <div class="stat-icon green"><i data-lucide="users"></i></div>
        </div>
      `;

      renderCharts(monthlyTrends || [], categoryStats || []);

      const reqEl = document.getElementById('admin-recent-requests');
      if (!recentRequests.length) {
        reqEl.innerHTML = '<div class="empty-state"><h4>No maintenance requests recorded</h4></div>';
      } else {
        reqEl.innerHTML = `
          <table class="data-table">
            <thead>
              <tr><th>Request #</th><th>Title</th><th>Facility</th><th>Priority</th><th>Status</th><th>Date</th></tr>
            </thead>
            <tbody>
              ${recentRequests
                .map(
                  (r) => `
                <tr>
                  <td><button type="button" class="btn-ghost btn-sm view-req-btn" data-id="${r.id}"><span class="code-pill">${escapeHtml(r.request_number)}</span></button></td>
                  <td><strong>${escapeHtml(r.title)}</strong><div style="font-size:12px;color:var(--text-muted);">${escapeHtml(r.requester_name)} &bull; ${escapeHtml(r.category_name)}</div></td>
                  <td>${escapeHtml(r.facility_name)}</td>
                  <td>${priorityBadge(r.priority)}</td>
                  <td>${statusBadge(r.status)}</td>
                  <td>${formatDate(r.created_at)}</td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
        `;
      }

      const pmEl = document.getElementById('admin-pm-alerts');
      if (!pmAlerts.length) {
        pmEl.innerHTML = '<div class="empty-state" style="padding:18px;"><h4>No upcoming PM alerts</h4></div>';
      } else {
        pmEl.innerHTML = `
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${pmAlerts
              .map(
                (p) => `
              <div style="padding:9px 11px;border-radius:6px;border:1px solid var(--border-color);background:${
                p.is_overdue ? 'var(--danger-soft)' : 'var(--bg-muted)'
              };">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <span class="code-pill">${escapeHtml(p.schedule_code)}</span>
                  ${p.is_overdue ? '<span class="badge badge-critical">Overdue</span>' : '<span class="badge badge-approved">Upcoming</span>'}
                </div>
                <div style="font-weight:600;font-size:13px;margin-top:4px;">${escapeHtml(p.title)}</div>
                <div style="font-size:12px;color:var(--text-secondary);">Due: ${formatDate(p.next_due_date)} &bull; ${escapeHtml(p.assigned_staff_name || 'Unassigned')}</div>
              </div>`
              )
              .join('')}
          </div>
        `;
      }

      const actEl = document.getElementById('admin-recent-activities');
      if (!recentActivities.length) {
        actEl.innerHTML = '<div class="empty-state" style="padding:18px;"><h4>No recent logs</h4></div>';
      } else {
        actEl.innerHTML = `
          <div class="timeline">
            ${recentActivities
              .slice(0, 6)
              .map(
                (a) => `
              <div class="timeline-item">
                <div class="timeline-meta"><strong>${escapeHtml(a.user_name || 'System')}</strong> &bull; ${formatDate(a.created_at, true)}</div>
                <div style="font-size:13px;">${escapeHtml(a.details || a.action)}</div>
              </div>`
              )
              .join('')}
          </div>
        `;
      }

      reqEl.querySelectorAll('.view-req-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          window.MaintenixRequestModal.open(btn.dataset.id, 'admin', loadDashboard);
        });
      });

      renderIcons();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function renderCharts(trends, categories) {
    if (typeof window.Chart !== 'function') return;

    const trendCtx = document.getElementById('trends-chart').getContext('2d');
    if (trendsChart) trendsChart.destroy();
    trendsChart = new window.Chart(trendCtx, {
      type: 'bar',
      data: {
        labels: trends.length ? trends.map((t) => t.label) : ['No Data'],
        datasets: [
          {
            label: 'Total Requests',
            data: trends.length ? trends.map((t) => Number(t.total)) : [0],
            backgroundColor: '#2563eb',
            borderRadius: 4,
          },
          {
            label: 'Completed',
            data: trends.length ? trends.map((t) => Number(t.completed)) : [0],
            backgroundColor: '#059669',
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { beginAtZero: true, ticks: { precision: 0 } },
        },
      },
    });

    const catCtx = document.getElementById('category-chart').getContext('2d');
    if (categoryChart) categoryChart.destroy();
    const nonZeroCats = categories.filter((c) => Number(c.total) > 0);
    const displayCats = nonZeroCats.length ? nonZeroCats : categories.slice(0, 6);
    categoryChart = new window.Chart(catCtx, {
      type: 'doughnut',
      data: {
        labels: displayCats.map((c) => c.category),
        datasets: [
          {
            data: displayCats.map((c) => Number(c.total)),
            backgroundColor: ['#2563eb', '#0284c7', '#059669', '#d97706', '#dc2626', '#475569', '#0f766e', '#64748b'],
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'right' },
        },
      },
    });
  }

  await loadDashboard();
});
