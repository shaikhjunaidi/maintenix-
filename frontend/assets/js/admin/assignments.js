document.addEventListener('DOMContentLoaded', async () => {
  const ctx = await window.MaintenixApp.init({
    allowedRoles: ['admin'],
    activeNav: 'assignments',
    breadcrumb: ['Task Assignments'],
  });
  if (!ctx) return;

  const { escapeHtml, formatDate, statusBadge, priorityBadge, toast, openModal, closeModal, renderIcons } =
    window.MaintenixUI;

  const tableWrap = document.getElementById('assignments-table');
  const staffFilterEl = document.getElementById('filter-staff');
  const statusFilterEl = document.getElementById('filter-status');
  const historyFilterEl = document.getElementById('filter-history');
  const assignForm = document.getElementById('assign-form');

  async function loadDropdowns() {
    const [staffRes, reqRes] = await Promise.all([
      window.MaintenixAPI.get('/api/users/staff'),
      window.MaintenixAPI.get('/api/maintenance'),
    ]);

    const staff = staffRes.data || [];
    const requests = (reqRes.data || []).filter((r) => !['Closed', 'Rejected'].includes(r.status));

    const staffOpts = staff
      .map(
        (s) =>
          `<option value="${s.id}">${escapeHtml(s.full_name)} (${escapeHtml(s.specialization || 'General')} • ${s.active_tasks} active)</option>`
      )
      .join('');

    staffFilterEl.innerHTML = `<option value="">All Staff</option>${staffOpts}`;
    document.getElementById('asg-staff').innerHTML = `<option value="">Select staff...</option>${staffOpts}`;
    document.getElementById('asg-request').innerHTML =
      '<option value="">Select request...</option>' +
      requests
        .map(
          (r) =>
            `<option value="${r.id}">${escapeHtml(r.request_number)} — ${escapeHtml(r.title)} [${escapeHtml(r.status)}]</option>`
        )
        .join('');
  }

  async function loadAssignments() {
    tableWrap.innerHTML = '<div class="loading-box"><div class="spinner"></div><span>Loading assignments...</span></div>';
    const params = new URLSearchParams();
    if (staffFilterEl.value) params.set('staffId', staffFilterEl.value);
    if (statusFilterEl.value) params.set('status', statusFilterEl.value);
    params.set('onlyCurrent', historyFilterEl.value);

    try {
      const res = await window.MaintenixAPI.get(`/api/assignments?${params.toString()}`);
      const rows = res.data || [];

      if (!rows.length) {
        tableWrap.innerHTML = '<div class="empty-state"><h4>No task assignments found</h4></div>';
        return;
      }

      tableWrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>Request #</th>
              <th>Task &amp; Facility</th>
              <th>Assigned Staff</th>
              <th>Priority</th>
              <th>Assignment Status</th>
              <th>Deadline</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (a) => `
              <tr>
                <td><button type="button" class="btn-ghost btn-sm view-req-btn" data-req="${a.request_id}"><span class="code-pill">${escapeHtml(a.request_number)}</span></button></td>
                <td>
                  <strong>${escapeHtml(a.request_title)}</strong>
                  <div style="font-size:12px;color:var(--text-muted);">${escapeHtml(a.facility_name)} &bull; ${escapeHtml(a.category_name)}</div>
                </td>
                <td>
                  <strong>${escapeHtml(a.staff_name)}</strong>
                  <div style="font-size:12px;color:var(--text-muted);">${escapeHtml(a.specialization || 'Technician')}</div>
                </td>
                <td>${priorityBadge(a.priority)}</td>
                <td>${statusBadge(a.status)}</td>
                <td>${formatDate(a.deadline, true)}</td>
                <td>
                  ${
                    a.is_current && !['Closed', 'Rejected'].includes(a.request_status)
                      ? `<button type="button" class="btn btn-secondary btn-sm reassign-btn" data-req="${a.request_id}" data-staff="${a.staff_id}" data-inst="${escapeHtml(a.instructions || '')}">Reassign</button>`
                      : '<span style="color:var(--text-muted);font-size:12px;">Historical</span>'
                  }
                </td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      `;

      tableWrap.querySelectorAll('.view-req-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          window.MaintenixRequestModal.open(btn.dataset.req, 'admin', loadAssignments);
        });
      });

      tableWrap.querySelectorAll('.reassign-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.getElementById('assign-modal-title').textContent = 'Reassign Maintenance Task';
          document.getElementById('asg-request').value = btn.dataset.req;
          document.getElementById('asg-staff').value = btn.dataset.staff;
          document.getElementById('asg-instructions').value = btn.dataset.inst || '';
          openModal('assign-modal');
        });
      });

      renderIcons();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  document.getElementById('open-assign-btn').addEventListener('click', () => {
    document.getElementById('assign-modal-title').textContent = 'Assign Maintenance Request';
    assignForm.reset();
    openModal('assign-modal');
  });

  document.querySelectorAll('[data-close-assign]').forEach((b) =>
    b.addEventListener('click', () => closeModal('assign-modal'))
  );

  assignForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await window.MaintenixAPI.post('/api/assignments', {
        requestId: Number(document.getElementById('asg-request').value),
        staffId: Number(document.getElementById('asg-staff').value),
        deadline: document.getElementById('asg-deadline').value || null,
        instructions: document.getElementById('asg-instructions').value.trim(),
      });
      toast('Task assigned successfully.', 'success');
      closeModal('assign-modal');
      await loadDropdowns();
      await loadAssignments();
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  [staffFilterEl, statusFilterEl, historyFilterEl].forEach((el) =>
    el.addEventListener('change', loadAssignments)
  );

  await loadDropdowns();
  await loadAssignments();
});
