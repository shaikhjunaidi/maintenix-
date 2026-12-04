document.addEventListener('DOMContentLoaded', async () => {
  const ctx = await window.MaintenixApp.init({
    allowedRoles: ['employee'],
    activeNav: 'requests',
    breadcrumb: ['My Requests'],
  });
  if (!ctx) return;

  const { escapeHtml, formatDate, statusBadge, priorityBadge, toast, renderIcons } = window.MaintenixUI;
  const searchEl = document.getElementById('filter-search');
  const statusEl = document.getElementById('filter-status');
  const priorityEl = document.getElementById('filter-priority');
  const tableWrap = document.getElementById('emp-requests-table');

  async function loadRequests() {
    tableWrap.innerHTML = '<div class="loading-box"><div class="spinner"></div><span>Loading requests...</span></div>';
    const params = new URLSearchParams();
    if (searchEl.value.trim()) params.set('search', searchEl.value.trim());
    if (statusEl.value) params.set('status', statusEl.value);
    if (priorityEl.value) params.set('priority', priorityEl.value);

    try {
      const res = await window.MaintenixAPI.get(`/api/maintenance?${params.toString()}`);
      const rows = res.data || [];

      if (!rows.length) {
        tableWrap.innerHTML = `<div class="empty-state"><h4>No matching maintenance requests</h4><p>Try adjusting filters or submit a new complaint.</p></div>`;
        return;
      }

      tableWrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>Request #</th>
              <th>Title &amp; Category</th>
              <th>Facility / Asset</th>
              <th>Priority</th>
              <th>Status</th>
              <th>Assigned Staff</th>
              <th>Submitted</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (r) => `
              <tr>
                <td><span class="code-pill">${escapeHtml(r.request_number)}</span></td>
                <td>
                  <strong>${escapeHtml(r.title)}</strong>
                  <div style="font-size:12px;color:var(--text-muted);">${escapeHtml(r.category_name)}</div>
                </td>
                <td>
                  ${escapeHtml(r.facility_name)}
                  ${r.asset_name ? `<div style="font-size:12px;color:var(--text-muted);">${escapeHtml(r.asset_name)}</div>` : ''}
                </td>
                <td>${priorityBadge(r.priority)}</td>
                <td>${statusBadge(r.status)}</td>
                <td>${r.assigned_staff_name ? escapeHtml(r.assigned_staff_name) : '<span style="color:var(--text-muted);">Pending</span>'}</td>
                <td>${formatDate(r.created_at)}</td>
                <td><button type="button" class="btn btn-secondary btn-sm view-req-btn" data-id="${r.id}">Details</button></td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      `;

      tableWrap.querySelectorAll('.view-req-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          window.MaintenixRequestModal.open(btn.dataset.id, 'employee', loadRequests);
        });
      });
      renderIcons();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  searchEl.addEventListener('input', loadRequests);
  statusEl.addEventListener('change', loadRequests);
  priorityEl.addEventListener('change', loadRequests);

  await loadRequests();

  const urlReqId = new URLSearchParams(window.location.search).get('requestId');
  if (urlReqId) {
    window.MaintenixRequestModal.open(urlReqId, 'employee', loadRequests);
  }
});
