document.addEventListener('DOMContentLoaded', async () => {
  const ctx = await window.MaintenixApp.init({
    allowedRoles: ['admin'],
    activeNav: 'reports',
    breadcrumb: ['Reports'],
  });
  if (!ctx) return;

  const { escapeHtml, formatDate, statusBadge, priorityBadge, toast, renderIcons } = window.MaintenixUI;

  const typeEl = document.getElementById('report-type');
  const searchEl = document.getElementById('filter-search');
  const statusEl = document.getElementById('filter-status');
  const catEl = document.getElementById('filter-category');
  const startEl = document.getElementById('filter-start');
  const endEl = document.getElementById('filter-end');
  const summaryEl = document.getElementById('report-summary-cards');
  const chartsRow = document.getElementById('report-charts-row');
  const tableTitle = document.getElementById('report-table-title');
  const tableWrap = document.getElementById('report-table-wrap');

  let priorityChart = null;
  let monthlyChart = null;

  try {
    const catRes = await window.MaintenixAPI.get('/api/categories/maintenance');
    catEl.innerHTML =
      '<option value="">All Categories</option>' +
      (catRes.data || []).map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
  } catch (_) {}

  function buildMaintParams() {
    const p = new URLSearchParams();
    if (searchEl.value.trim()) p.set('search', searchEl.value.trim());
    if (statusEl.value) p.set('status', statusEl.value);
    if (catEl.value) p.set('categoryId', catEl.value);
    if (startEl.value) p.set('startDate', startEl.value);
    if (endEl.value) p.set('endDate', endEl.value);
    return p;
  }

  async function loadReport() {
    const type = typeEl.value;
    const isMaint = type === 'maintenance';
    [searchEl, statusEl, catEl, startEl, endEl].forEach((el) => {
      el.disabled = !isMaint;
      el.style.opacity = isMaint ? '1' : '0.45';
    });

    tableWrap.innerHTML = '<div class="loading-box"><div class="spinner"></div><span>Generating report...</span></div>';

    try {
      if (type === 'maintenance') {
        chartsRow.style.display = 'grid';
        tableTitle.textContent = 'Maintenance Requests Report';
        const res = await window.MaintenixAPI.get(`/api/reports/maintenance?${buildMaintParams().toString()}`);
        const { requests, summary, breakdowns } = res.data;

        summaryEl.innerHTML = `
          <div class="stat-card"><div><div class="stat-label">Total Requests</div><div class="stat-value">${summary.total}</div></div><div class="stat-icon blue"><i data-lucide="file-text"></i></div></div>
          <div class="stat-card"><div><div class="stat-label">Open / Pending</div><div class="stat-value">${summary.pending}</div></div><div class="stat-icon amber"><i data-lucide="clock"></i></div></div>
          <div class="stat-card"><div><div class="stat-label">Completed</div><div class="stat-value">${summary.completed}</div></div><div class="stat-icon green"><i data-lucide="check-circle-2"></i></div></div>
          <div class="stat-card"><div><div class="stat-label">Rejected</div><div class="stat-value">${summary.rejected}</div></div><div class="stat-icon red"><i data-lucide="x-circle"></i></div></div>
        `;

        renderMaintCharts(breakdowns);

        tableWrap.innerHTML = requests.length
          ? `<table class="data-table">
              <thead><tr><th>Request #</th><th>Title</th><th>Category</th><th>Facility</th><th>Priority</th><th>Status</th><th>Staff</th><th>Created</th></tr></thead>
              <tbody>
                ${requests
                  .map(
                    (r) => `<tr>
                    <td><span class="code-pill">${escapeHtml(r.request_number)}</span></td>
                    <td><strong>${escapeHtml(r.title)}</strong></td>
                    <td>${escapeHtml(r.category_name)}</td>
                    <td>${escapeHtml(r.facility_name)}</td>
                    <td>${priorityBadge(r.priority)}</td>
                    <td>${statusBadge(r.status)}</td>
                    <td>${escapeHtml(r.assigned_staff_name || 'Unassigned')}</td>
                    <td>${formatDate(r.created_at)}</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>`
          : '<div class="empty-state"><h4>No requests match the selected criteria</h4></div>';
      } else if (type === 'assets') {
        chartsRow.style.display = 'none';
        tableTitle.textContent = 'Facility & Asset Maintenance Breakdown';
        const res = await window.MaintenixAPI.get('/api/reports/assets');
        const { facilityWise, assetWise } = res.data;

        summaryEl.innerHTML = `
          <div class="stat-card"><div><div class="stat-label">Total Facilities</div><div class="stat-value">${facilityWise.length}</div></div><div class="stat-icon slate"><i data-lucide="map-pin"></i></div></div>
          <div class="stat-card"><div><div class="stat-label">Total Assets</div><div class="stat-value">${assetWise.length}</div></div><div class="stat-icon blue"><i data-lucide="cpu"></i></div></div>
        `;

        tableWrap.innerHTML = `
          <div style="padding:14px 18px;font-weight:600;background:var(--bg-muted);border-bottom:1px solid var(--border-color);">Facility-Wise Maintenance</div>
          <table class="data-table" style="margin-bottom:20px;">
            <thead><tr><th>Code</th><th>Facility</th><th>Building</th><th>Assets</th><th>Total Requests</th><th>Resolved</th><th>Status</th></tr></thead>
            <tbody>
              ${facilityWise
                .map(
                  (f) => `<tr>
                  <td><span class="code-pill">${escapeHtml(f.facility_code)}</span></td>
                  <td><strong>${escapeHtml(f.name)}</strong></td>
                  <td>${escapeHtml(f.building)}</td>
                  <td class="tabular-nums">${f.asset_count}</td>
                  <td class="tabular-nums">${f.total_requests}</td>
                  <td class="tabular-nums">${f.resolved_requests || 0}</td>
                  <td>${statusBadge(f.status)}</td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
          <div style="padding:14px 18px;font-weight:600;background:var(--bg-muted);border-top:1px solid var(--border-color);border-bottom:1px solid var(--border-color);">Asset-Wise Maintenance</div>
          <table class="data-table">
            <thead><tr><th>Code</th><th>Asset Name</th><th>Category</th><th>Facility</th><th>Condition</th><th>Status</th><th>Tickets</th></tr></thead>
            <tbody>
              ${assetWise
                .map(
                  (a) => `<tr>
                  <td><span class="code-pill">${escapeHtml(a.asset_code)}</span></td>
                  <td><strong>${escapeHtml(a.name)}</strong></td>
                  <td>${escapeHtml(a.category_name)}</td>
                  <td>${escapeHtml(a.facility_name)}</td>
                  <td>${escapeHtml(a.asset_condition)}</td>
                  <td>${statusBadge(a.status)}</td>
                  <td class="tabular-nums">${a.request_count}</td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
        `;
      } else if (type === 'staff') {
        chartsRow.style.display = 'none';
        tableTitle.textContent = 'Maintenance Staff Performance Report';
        const res = await window.MaintenixAPI.get('/api/reports/staff');
        const rows = res.data || [];

        const totalDone = rows.reduce((s, r) => s + Number(r.completed_tasks || 0), 0);
        const totalOverdue = rows.reduce((s, r) => s + Number(r.overdue_tasks || 0), 0);
        summaryEl.innerHTML = `
          <div class="stat-card"><div><div class="stat-label">Staff Count</div><div class="stat-value">${rows.length}</div></div><div class="stat-icon blue"><i data-lucide="users"></i></div></div>
          <div class="stat-card"><div><div class="stat-label">Completed Tasks</div><div class="stat-value">${totalDone}</div></div><div class="stat-icon green"><i data-lucide="check-circle-2"></i></div></div>
          <div class="stat-card"><div><div class="stat-label">Overdue Active Tasks</div><div class="stat-value">${totalOverdue}</div></div><div class="stat-icon red"><i data-lucide="alert-triangle"></i></div></div>
        `;

        tableWrap.innerHTML = rows.length
          ? `<table class="data-table">
              <thead><tr><th>Code</th><th>Staff Name</th><th>Specialization</th><th>Status</th><th>Total Assigned</th><th>Completed</th><th>Active</th><th>Overdue</th></tr></thead>
              <tbody>
                ${rows
                  .map(
                    (s) => `<tr>
                    <td><span class="code-pill">${escapeHtml(s.employee_code)}</span></td>
                    <td><strong>${escapeHtml(s.full_name)}</strong></td>
                    <td>${escapeHtml(s.specialization || '—')}</td>
                    <td>${statusBadge(s.is_active ? 'Active' : 'Inactive')}</td>
                    <td class="tabular-nums">${s.total_assignments}</td>
                    <td class="tabular-nums">${s.completed_tasks}</td>
                    <td class="tabular-nums">${s.active_tasks}</td>
                    <td class="tabular-nums" style="color:${s.overdue_tasks > 0 ? 'var(--danger)' : 'inherit'};font-weight:${s.overdue_tasks > 0 ? '700' : '400'};">${s.overdue_tasks}</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>`
          : '<div class="empty-state"><h4>No maintenance staff found</h4></div>';
      } else if (type === 'preventive') {
        chartsRow.style.display = 'none';
        tableTitle.textContent = 'Preventive Maintenance History';
        const res = await window.MaintenixAPI.get('/api/reports/preventive');
        const rows = res.data || [];

        const overdueCount = rows.filter((p) => p.is_overdue).length;
        summaryEl.innerHTML = `
          <div class="stat-card"><div><div class="stat-label">Total Schedules</div><div class="stat-value">${rows.length}</div></div><div class="stat-icon blue"><i data-lucide="calendar"></i></div></div>
          <div class="stat-card"><div><div class="stat-label">Overdue</div><div class="stat-value">${overdueCount}</div></div><div class="stat-icon red"><i data-lucide="alert-triangle"></i></div></div>
        `;

        tableWrap.innerHTML = rows.length
          ? `<table class="data-table">
              <thead><tr><th>Code</th><th>Schedule</th><th>Frequency</th><th>Target</th><th>Staff</th><th>Next Due</th><th>Last Completed</th><th>Status</th></tr></thead>
              <tbody>
                ${rows
                  .map(
                    (p) => `<tr>
                    <td><span class="code-pill">${escapeHtml(p.schedule_code)}</span></td>
                    <td><strong>${escapeHtml(p.title)}</strong><div style="font-size:12px;color:var(--text-muted);">${escapeHtml(p.maintenance_type)}</div></td>
                    <td>${escapeHtml(p.frequency)}</td>
                    <td>${escapeHtml(p.facility_name || p.asset_name || '—')}</td>
                    <td>${escapeHtml(p.assigned_staff_name || 'Unassigned')}</td>
                    <td>${formatDate(p.next_due_date)} ${p.is_overdue ? '<span class="badge badge-critical">Overdue</span>' : ''}</td>
                    <td>${formatDate(p.last_completed_at, true)}</td>
                    <td>${statusBadge(p.status)}</td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>`
          : '<div class="empty-state"><h4>No preventive schedules found</h4></div>';
      }

      renderIcons();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function renderMaintCharts(breakdowns) {
    if (typeof window.Chart !== 'function') return;

    const pCtx = document.getElementById('rep-priority-chart').getContext('2d');
    if (priorityChart) priorityChart.destroy();
    const byPrio = breakdowns.byPriority || [];
    priorityChart = new window.Chart(pCtx, {
      type: 'pie',
      data: {
        labels: byPrio.length ? byPrio.map((x) => x.priority) : ['None'],
        datasets: [
          {
            data: byPrio.length ? byPrio.map((x) => Number(x.total)) : [0],
            backgroundColor: ['#64748b', '#0284c7', '#d97706', '#dc2626'],
          },
        ],
      },
      options: { responsive: true, maintainAspectRatio: false },
    });

    const mCtx = document.getElementById('rep-monthly-chart').getContext('2d');
    if (monthlyChart) monthlyChart.destroy();
    const monthly = breakdowns.monthlyActivity || [];
    monthlyChart = new window.Chart(mCtx, {
      type: 'line',
      data: {
        labels: monthly.length ? monthly.map((x) => x.label) : ['None'],
        datasets: [
          {
            label: 'Total Requests',
            data: monthly.length ? monthly.map((x) => Number(x.total)) : [0],
            borderColor: '#2563eb',
            backgroundColor: 'rgba(37, 99, 235, 0.12)',
            fill: true,
            tension: 0.25,
          },
          {
            label: 'Completed',
            data: monthly.length ? monthly.map((x) => Number(x.completed)) : [0],
            borderColor: '#059669',
            tension: 0.25,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
      },
    });
  }

  document.getElementById('export-csv-btn').addEventListener('click', () => {
    const type = typeEl.value;
    if (type === 'maintenance') {
      const p = buildMaintParams();
      p.set('format', 'csv');
      window.location.href = `/api/reports/maintenance?${p.toString()}`;
    } else {
      window.location.href = `/api/reports/${type}?format=csv`;
    }
  });

  document.getElementById('print-report-btn').addEventListener('click', () => {
    window.print();
  });

  [typeEl, statusEl, catEl, startEl, endEl].forEach((el) => el.addEventListener('change', loadReport));
  searchEl.addEventListener('input', loadReport);

  await loadReport();
});
