document.addEventListener('DOMContentLoaded', async () => {
  const ctx = await window.MaintenixApp.init({
    allowedRoles: ['admin'],
    activeNav: 'activity-logs',
    breadcrumb: ['Activity Logs'],
  });
  if (!ctx) return;

  const { escapeHtml, formatDate, toast, renderIcons } = window.MaintenixUI;
  const tableWrap = document.getElementById('logs-table');
  const searchEl = document.getElementById('filter-search');
  const moduleEl = document.getElementById('filter-module');

  async function loadLogs() {
    tableWrap.innerHTML = '<div class="loading-box"><div class="spinner"></div><span>Loading activity logs...</span></div>';
    const params = new URLSearchParams();
    if (searchEl.value.trim()) params.set('search', searchEl.value.trim());
    if (moduleEl.value) params.set('module', moduleEl.value);

    try {
      const res = await window.MaintenixAPI.get(`/api/reports/activity-logs?${params.toString()}`);
      const rows = res.data || [];

      if (!rows.length) {
        tableWrap.innerHTML = '<div class="empty-state"><h4>No activity logs found</h4></div>';
        return;
      }

      tableWrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>User</th>
              <th>Module</th>
              <th>Action</th>
              <th>Record ID</th>
              <th>Details</th>
              <th>IP Address</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (l) => `
              <tr>
                <td style="white-space:nowrap;">${formatDate(l.created_at, true)}</td>
                <td>${escapeHtml(l.user_name || 'System')}${l.user_role ? `<div style="font-size:11.5px;color:var(--text-muted);">${escapeHtml(l.user_role)}</div>` : ''}</td>
                <td><span class="code-pill">${escapeHtml(l.module)}</span></td>
                <td><strong>${escapeHtml(l.action)}</strong></td>
                <td class="tabular-nums">${escapeHtml(l.record_id || '—')}</td>
                <td>${escapeHtml(l.details || '—')}</td>
                <td class="tabular-nums">${escapeHtml(l.ip_address || '—')}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      `;
      renderIcons();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  searchEl.addEventListener('input', loadLogs);
  moduleEl.addEventListener('change', loadLogs);
  await loadLogs();
});
