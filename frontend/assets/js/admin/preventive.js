document.addEventListener('DOMContentLoaded', async () => {
  const ctx = await window.MaintenixApp.init({
    allowedRoles: ['admin'],
    activeNav: 'preventive',
    breadcrumb: ['Preventive Maintenance'],
  });
  if (!ctx) return;

  const { escapeHtml, formatDate, statusBadge, toast, confirmDialog, openModal, closeModal, renderIcons } =
    window.MaintenixUI;

  const tableWrap = document.getElementById('pm-table');
  const searchEl = document.getElementById('filter-search');
  const dueEl = document.getElementById('filter-due');
  const statusEl = document.getElementById('filter-status');
  const freqEl = document.getElementById('pm-frequency');
  const customWrap = document.getElementById('pm-custom-days-wrap');
  const form = document.getElementById('pm-form');

  let pmCache = [];

  async function loadDropdowns() {
    const [facRes, astRes, staffRes] = await Promise.all([
      window.MaintenixAPI.get('/api/facilities'),
      window.MaintenixAPI.get('/api/assets'),
      window.MaintenixAPI.get('/api/users/staff'),
    ]);

    document.getElementById('pm-facility').innerHTML =
      '<option value="">None</option>' +
      (facRes.data || []).map((f) => `<option value="${f.id}">${escapeHtml(f.name)}</option>`).join('');
    document.getElementById('pm-asset').innerHTML =
      '<option value="">None</option>' +
      (astRes.data || []).map((a) => `<option value="${a.id}">${escapeHtml(a.name)} [${escapeHtml(a.asset_code)}]</option>`).join('');
    document.getElementById('pm-staff').innerHTML =
      '<option value="">Unassigned</option>' +
      (staffRes.data || []).map((s) => `<option value="${s.id}">${escapeHtml(s.full_name)}</option>`).join('');
  }

  async function loadSchedules() {
    tableWrap.innerHTML = '<div class="loading-box"><div class="spinner"></div><span>Loading schedules...</span></div>';
    const params = new URLSearchParams();
    if (searchEl.value.trim()) params.set('search', searchEl.value.trim());
    if (dueEl.value) params.set('filter', dueEl.value);
    if (statusEl.value) params.set('status', statusEl.value);

    try {
      const res = await window.MaintenixAPI.get(`/api/preventive-maintenance?${params.toString()}`);
      pmCache = res.data || [];

      if (!pmCache.length) {
        tableWrap.innerHTML = '<div class="empty-state"><h4>No preventive schedules found</h4></div>';
        return;
      }

      tableWrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Title &amp; Type</th>
              <th>Target</th>
              <th>Frequency</th>
              <th>Next Due</th>
              <th>Staff</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${pmCache
              .map(
                (p) => `
              <tr>
                <td><span class="code-pill">${escapeHtml(p.schedule_code)}</span></td>
                <td><strong>${escapeHtml(p.title)}</strong><div style="font-size:12px;color:var(--text-muted);">${escapeHtml(p.maintenance_type)}</div></td>
                <td>${escapeHtml(p.facility_name || '—')}${p.asset_name ? `<div style="font-size:12px;color:var(--text-muted);">${escapeHtml(p.asset_name)}</div>` : ''}</td>
                <td>${escapeHtml(p.frequency)}</td>
                <td>
                  ${formatDate(p.next_due_date)}
                  ${p.is_overdue ? '<div><span class="badge badge-critical">Overdue</span></div>' : ''}
                </td>
                <td>${escapeHtml(p.assigned_staff_name || 'Unassigned')}</td>
                <td>${statusBadge(p.status)}</td>
                <td>
                  <div style="display:flex;gap:6px;">
                    ${p.status === 'Active' ? `<button type="button" class="btn btn-success btn-sm complete-pm-btn" data-id="${p.id}">Complete</button>` : ''}
                    <button type="button" class="btn btn-secondary btn-sm edit-pm-btn" data-id="${p.id}">Edit</button>
                    <button type="button" class="btn btn-ghost btn-sm del-pm-btn" data-id="${p.id}" style="color:var(--danger);">Delete</button>
                  </div>
                </td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      `;

      tableWrap.querySelectorAll('.complete-pm-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const notes = window.prompt('Enter completion / inspection notes:', 'Completed scheduled preventive inspection.');
          if (notes === null) return;
          try {
            const res = await window.MaintenixAPI.post(`/api/preventive-maintenance/${btn.dataset.id}/complete`, {
              completionNotes: notes.trim(),
            });
            toast(res.message || 'Preventive cycle recorded.', 'success');
            await loadSchedules();
          } catch (err) {
            toast(err.message, 'error');
          }
        });
      });

      tableWrap.querySelectorAll('.edit-pm-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = pmCache.find((x) => String(x.id) === String(btn.dataset.id));
          if (!item) return;
          document.getElementById('pm-modal-title').textContent = `Edit Schedule — ${item.schedule_code}`;
          document.getElementById('pm-id').value = item.id;
          document.getElementById('pm-title').value = item.title;
          document.getElementById('pm-type').value = item.maintenance_type;
          document.getElementById('pm-frequency').value = item.frequency;
          customWrap.style.display = item.frequency === 'Custom' ? 'flex' : 'none';
          document.getElementById('pm-custom-days').value = item.custom_interval_days || 30;
          document.getElementById('pm-date').value = String(item.next_due_date).slice(0, 10);
          document.getElementById('pm-facility').value = item.facility_id || '';
          document.getElementById('pm-asset').value = item.asset_id || '';
          document.getElementById('pm-staff').value = item.assigned_staff_id || '';
          document.getElementById('pm-status').value = item.status;
          document.getElementById('pm-instructions').value = item.instructions || '';
          openModal('pm-modal');
        });
      });

      tableWrap.querySelectorAll('.del-pm-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const ok = await confirmDialog({
            title: 'Delete Schedule',
            message: 'Remove this preventive maintenance schedule?',
            confirmText: 'Delete',
            danger: true,
          });
          if (!ok) return;
          try {
            await window.MaintenixAPI.delete(`/api/preventive-maintenance/${btn.dataset.id}`);
            toast('Schedule deleted.', 'success');
            await loadSchedules();
          } catch (err) {
            toast(err.message, 'error');
          }
        });
      });

      renderIcons();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  freqEl.addEventListener('change', () => {
    customWrap.style.display = freqEl.value === 'Custom' ? 'flex' : 'none';
  });

  document.getElementById('add-pm-btn').addEventListener('click', () => {
    document.getElementById('pm-modal-title').textContent = 'New Preventive Schedule';
    form.reset();
    document.getElementById('pm-id').value = '';
    customWrap.style.display = 'none';
    document.getElementById('pm-date').value = new Date().toISOString().slice(0, 10);
    openModal('pm-modal');
  });

  document.querySelectorAll('[data-close-pm]').forEach((b) =>
    b.addEventListener('click', () => closeModal('pm-modal'))
  );

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('pm-id').value;
    const payload = {
      title: document.getElementById('pm-title').value.trim(),
      maintenanceType: document.getElementById('pm-type').value.trim(),
      frequency: freqEl.value,
      customIntervalDays: document.getElementById('pm-custom-days').value,
      startDate: document.getElementById('pm-date').value,
      nextDueDate: document.getElementById('pm-date').value,
      facilityId: document.getElementById('pm-facility').value || null,
      assetId: document.getElementById('pm-asset').value || null,
      assignedStaffId: document.getElementById('pm-staff').value || null,
      status: document.getElementById('pm-status').value,
      instructions: document.getElementById('pm-instructions').value.trim(),
    };

    try {
      if (id) {
        await window.MaintenixAPI.put(`/api/preventive-maintenance/${id}`, payload);
        toast('Preventive schedule updated.', 'success');
      } else {
        await window.MaintenixAPI.post('/api/preventive-maintenance', payload);
        toast('Preventive schedule created.', 'success');
      }
      closeModal('pm-modal');
      await loadSchedules();
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  searchEl.addEventListener('input', loadSchedules);
  dueEl.addEventListener('change', loadSchedules);
  statusEl.addEventListener('change', loadSchedules);

  await loadDropdowns();
  await loadSchedules();
});
