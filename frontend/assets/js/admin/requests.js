document.addEventListener('DOMContentLoaded', async () => {
  const ctx = await window.MaintenixApp.init({
    allowedRoles: ['admin'],
    activeNav: 'requests',
    breadcrumb: ['Maintenance Requests'],
  });
  if (!ctx) return;

  const { escapeHtml, formatDate, statusBadge, priorityBadge, toast, openModal, closeModal, renderIcons } =
    window.MaintenixUI;

  const tableWrap = document.getElementById('admin-requests-table');
  const searchEl = document.getElementById('filter-search');
  const statusEl = document.getElementById('filter-status');
  const catEl = document.getElementById('filter-category');
  const priorityEl = document.getElementById('filter-priority');
  const startEl = document.getElementById('filter-start-date');
  const endEl = document.getElementById('filter-end-date');

  let activeStaff = [];

  async function loadFilters() {
    const [catRes, staffRes] = await Promise.all([
      window.MaintenixAPI.get('/api/categories/maintenance'),
      window.MaintenixAPI.get('/api/users/staff'),
    ]);
    catEl.innerHTML =
      '<option value="">All Categories</option>' +
      (catRes.data || []).map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
    activeStaff = staffRes.data || [];
    document.getElementById('qa-staff').innerHTML =
      '<option value="">Select staff member...</option>' +
      activeStaff
        .map(
          (s) =>
            `<option value="${s.id}">${escapeHtml(s.full_name)} (${escapeHtml(s.specialization || 'General')} • ${s.active_tasks} active)</option>`
        )
        .join('');
  }

  async function loadRequests() {
    tableWrap.innerHTML = '<div class="loading-box"><div class="spinner"></div><span>Loading requests...</span></div>';
    const params = new URLSearchParams();
    if (searchEl.value.trim()) params.set('search', searchEl.value.trim());
    if (statusEl.value) params.set('status', statusEl.value);
    if (catEl.value) params.set('categoryId', catEl.value);
    if (priorityEl.value) params.set('priority', priorityEl.value);
    if (startEl.value) params.set('startDate', startEl.value);
    if (endEl.value) params.set('endDate', endEl.value);

    try {
      const res = await window.MaintenixAPI.get(`/api/maintenance?${params.toString()}`);
      const rows = res.data || [];

      if (!rows.length) {
        tableWrap.innerHTML = '<div class="empty-state"><h4>No maintenance requests match these filters</h4></div>';
        return;
      }

      tableWrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>Request #</th>
              <th>Title &amp; Category</th>
              <th>Facility / Requester</th>
              <th>Priority</th>
              <th>Status</th>
              <th>Assigned To</th>
              <th>Created</th>
              <th>Actions</th>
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
                  <div style="font-size:12px;color:var(--text-muted);">By ${escapeHtml(r.requester_name)}</div>
                </td>
                <td>${priorityBadge(r.priority)}</td>
                <td>${statusBadge(r.status)}</td>
                <td>${r.assigned_staff_name ? escapeHtml(r.assigned_staff_name) : '<span style="color:var(--text-muted);">Unassigned</span>'}</td>
                <td>${formatDate(r.created_at)}</td>
                <td>
                  <div style="display:flex;gap:6px;">
                    <button type="button" class="btn btn-secondary btn-sm view-req-btn" data-id="${r.id}">Manage</button>
                    ${
                      !['Closed', 'Rejected'].includes(r.status)
                        ? `<button type="button" class="btn btn-primary btn-sm assign-req-btn" data-id="${r.id}" data-label="${escapeHtml(r.request_number + ' — ' + r.title)}">${r.assigned_staff_id ? 'Reassign' : 'Assign'}</button>`
                        : ''
                    }
                  </div>
                </td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      `;

      tableWrap.querySelectorAll('.view-req-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          window.MaintenixRequestModal.open(btn.dataset.id, 'admin', loadRequests);
        });
      });

      tableWrap.querySelectorAll('.assign-req-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.getElementById('qa-request-id').value = btn.dataset.id;
          document.getElementById('qa-request-label').textContent = btn.dataset.label;
          document.getElementById('qa-instructions').value = '';
          openModal('quick-assign-modal');
        });
      });

      renderIcons();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  document.querySelectorAll('[data-close-assign]').forEach((b) =>
    b.addEventListener('click', () => closeModal('quick-assign-modal'))
  );

  document.getElementById('quick-assign-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await window.MaintenixAPI.post('/api/assignments', {
        requestId: Number(document.getElementById('qa-request-id').value),
        staffId: Number(document.getElementById('qa-staff').value),
        deadline: document.getElementById('qa-deadline').value || null,
        instructions: document.getElementById('qa-instructions').value.trim(),
      });
      toast('Task assigned successfully.', 'success');
      closeModal('quick-assign-modal');
      await loadFilters();
      await loadRequests();
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  [searchEl, statusEl, catEl, priorityEl, startEl, endEl].forEach((el) => {
    el.addEventListener(el.tagName === 'INPUT' && el.type === 'text' ? 'input' : 'change', loadRequests);
  });

  await loadFilters();
  await loadRequests();

  const urlReqId = new URLSearchParams(window.location.search).get('requestId');
  if (urlReqId) {
    window.MaintenixRequestModal.open(urlReqId, 'admin', loadRequests);
  }
});
