document.addEventListener('DOMContentLoaded', async () => {
  const ctx = await window.MaintenixApp.init({
    allowedRoles: ['staff'],
    activeNav: 'preventive',
    breadcrumb: ['Preventive Maintenance'],
  });
  if (!ctx) return;

  const { escapeHtml, formatDate, statusBadge, toast, openModal, closeModal, renderIcons } = window.MaintenixUI;
  const tableWrap = document.getElementById('staff-pm-table');
  const filterEl = document.getElementById('pm-filter');
  const completeForm = document.getElementById('pm-complete-form');

  async function loadSchedules() {
    tableWrap.innerHTML = '<div class="loading-box"><div class="spinner"></div><span>Loading schedules...</span></div>';
    const filter = filterEl.value;
    try {
      const res = await window.MaintenixAPI.get(
        `/api/preventive-maintenance${filter ? `?filter=${encodeURIComponent(filter)}` : ''}`
      );
      const rows = res.data || [];

      if (!rows.length) {
        tableWrap.innerHTML = `<div class="empty-state"><h4>No preventive schedules assigned</h4></div>`;
        return;
      }

      tableWrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Schedule Title</th>
              <th>Facility / Asset</th>
              <th>Frequency</th>
              <th>Next Due</th>
              <th>Last Completed</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (p) => `
              <tr>
                <td><span class="code-pill">${escapeHtml(p.schedule_code)}</span></td>
                <td>
                  <strong>${escapeHtml(p.title)}</strong>
                  <div style="font-size:12px;color:var(--text-muted);">${escapeHtml(p.maintenance_type)}</div>
                </td>
                <td>${escapeHtml(p.facility_name || '—')}${p.asset_name ? `<div style="font-size:12px;color:var(--text-muted);">${escapeHtml(p.asset_name)}</div>` : ''}</td>
                <td>${escapeHtml(p.frequency)}</td>
                <td>
                  ${formatDate(p.next_due_date)}
                  ${p.is_overdue ? '<div><span class="badge badge-critical">Overdue</span></div>' : ''}
                </td>
                <td>${formatDate(p.last_completed_at, true)}</td>
                <td>${statusBadge(p.status)}</td>
                <td>
                  ${
                    p.status === 'Active'
                      ? `<button type="button" class="btn btn-success btn-sm complete-pm-btn" data-id="${p.id}" data-title="${escapeHtml(p.title)}">Record Completion</button>`
                      : '—'
                  }
                </td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      `;

      tableWrap.querySelectorAll('.complete-pm-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.getElementById('pm-complete-id').value = btn.dataset.id;
          document.getElementById('pm-complete-title').textContent = btn.dataset.title;
          document.getElementById('pm-complete-notes').value = '';
          openModal('pm-complete-modal');
        });
      });
      renderIcons();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  document.querySelectorAll('[data-close-pm]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal('pm-complete-modal'));
  });

  completeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('pm-complete-id').value;
    const notes = document.getElementById('pm-complete-notes').value.trim();
    try {
      const res = await window.MaintenixAPI.post(`/api/preventive-maintenance/${id}/complete`, {
        completionNotes: notes,
      });
      toast(res.message || 'Maintenance cycle completed.', 'success');
      closeModal('pm-complete-modal');
      await loadSchedules();
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  filterEl.addEventListener('change', loadSchedules);
  await loadSchedules();
});
