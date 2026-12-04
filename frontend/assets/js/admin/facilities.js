document.addEventListener('DOMContentLoaded', async () => {
  const ctx = await window.MaintenixApp.init({
    allowedRoles: ['admin'],
    activeNav: 'facilities',
    breadcrumb: ['Facilities'],
  });
  if (!ctx) return;

  const { escapeHtml, formatDate, statusBadge, priorityBadge, toast, confirmDialog, openModal, closeModal, renderIcons } =
    window.MaintenixUI;

  const tableWrap = document.getElementById('facilities-table');
  const searchEl = document.getElementById('filter-search');
  const statusEl = document.getElementById('filter-status');
  const form = document.getElementById('facility-form');

  let facilitiesCache = [];

  async function loadFacilities() {
    tableWrap.innerHTML = '<div class="loading-box"><div class="spinner"></div><span>Loading facilities...</span></div>';
    const params = new URLSearchParams();
    if (searchEl.value.trim()) params.set('search', searchEl.value.trim());
    if (statusEl.value) params.set('status', statusEl.value);

    try {
      const res = await window.MaintenixAPI.get(`/api/facilities?${params.toString()}`);
      facilitiesCache = res.data || [];

      if (!facilitiesCache.length) {
        tableWrap.innerHTML = '<div class="empty-state"><h4>No facilities found</h4><p>Add a facility space to begin tracking assets and complaints.</p></div>';
        return;
      }

      tableWrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Name &amp; Type</th>
              <th>Location</th>
              <th>Assets</th>
              <th>Requests</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${facilitiesCache
              .map(
                (f) => `
              <tr>
                <td><span class="code-pill">${escapeHtml(f.facility_code)}</span></td>
                <td><strong>${escapeHtml(f.name)}</strong><div style="font-size:12px;color:var(--text-muted);">${escapeHtml(f.facility_type)}</div></td>
                <td>${escapeHtml(f.building)}, ${escapeHtml(f.floor)}${f.room_number ? ` • ${escapeHtml(f.room_number)}` : ''}</td>
                <td class="tabular-nums">${f.asset_count}</td>
                <td class="tabular-nums">${f.request_count}</td>
                <td>${statusBadge(f.status)}</td>
                <td>
                  <div style="display:flex;gap:6px;">
                    <button type="button" class="btn btn-secondary btn-sm view-fac-btn" data-id="${f.id}">Details</button>
                    <button type="button" class="btn btn-secondary btn-sm edit-fac-btn" data-id="${f.id}">Edit</button>
                    <button type="button" class="btn btn-ghost btn-sm del-fac-btn" data-id="${f.id}" data-name="${escapeHtml(f.name)}" style="color:var(--danger);">Delete</button>
                  </div>
                </td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      `;

      tableWrap.querySelectorAll('.view-fac-btn').forEach((btn) => {
        btn.addEventListener('click', () => viewDetails(btn.dataset.id));
      });
      tableWrap.querySelectorAll('.edit-fac-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = facilitiesCache.find((x) => String(x.id) === String(btn.dataset.id));
          if (item) openEditModal(item);
        });
      });
      tableWrap.querySelectorAll('.del-fac-btn').forEach((btn) => {
        btn.addEventListener('click', () => deleteItem(btn.dataset.id, btn.dataset.name));
      });
      renderIcons();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function openAddModal() {
    document.getElementById('fac-modal-title').textContent = 'Add Facility';
    form.reset();
    document.getElementById('fac-id').value = '';
    openModal('facility-modal');
  }

  function openEditModal(f) {
    document.getElementById('fac-modal-title').textContent = `Edit Facility — ${f.facility_code}`;
    document.getElementById('fac-id').value = f.id;
    document.getElementById('fac-code').value = f.facility_code || '';
    document.getElementById('fac-status').value = f.status || 'Active';
    document.getElementById('fac-name').value = f.name || '';
    document.getElementById('fac-type').value = f.facility_type || 'Classroom';
    document.getElementById('fac-building').value = f.building || '';
    document.getElementById('fac-floor').value = f.floor || '';
    document.getElementById('fac-room').value = f.room_number || '';
    document.getElementById('fac-capacity').value = f.capacity ?? '';
    document.getElementById('fac-description').value = f.description || '';
    openModal('facility-modal');
  }

  async function viewDetails(id) {
    const body = document.getElementById('fac-detail-body');
    body.innerHTML = '<div class="loading-box"><div class="spinner"></div></div>';
    openModal('facility-detail-modal');
    try {
      const res = await window.MaintenixAPI.get(`/api/facilities/${id}`);
      const { facility, assets, maintenanceHistory } = res.data;
      document.getElementById('fac-detail-title').textContent = `${facility.facility_code} — ${facility.name}`;

      body.innerHTML = `
        <div class="form-grid" style="background:var(--bg-muted);padding:12px;border-radius:8px;border:1px solid var(--border-color);margin-bottom:16px;">
          <div><div class="form-hint">Type</div><strong>${escapeHtml(facility.facility_type)}</strong></div>
          <div><div class="form-hint">Status</div>${statusBadge(facility.status)}</div>
          <div><div class="form-hint">Location</div><strong>${escapeHtml(facility.building)}, ${escapeHtml(facility.floor)}</strong></div>
          <div><div class="form-hint">Room / Capacity</div><strong>${escapeHtml(facility.room_number || '—')} / ${facility.capacity ?? '—'}</strong></div>
        </div>
        <h4 style="margin-bottom:8px;">Associated Assets (${assets.length})</h4>
        ${
          assets.length
            ? `<table class="data-table" style="margin-bottom:16px;"><thead><tr><th>Code</th><th>Name</th><th>Category</th><th>Condition</th><th>Status</th></tr></thead><tbody>
                ${assets.map((a) => `<tr><td><span class="code-pill">${escapeHtml(a.asset_code)}</span></td><td>${escapeHtml(a.name)}</td><td>${escapeHtml(a.category_name)}</td><td>${escapeHtml(a.asset_condition)}</td><td>${statusBadge(a.status)}</td></tr>`).join('')}
               </tbody></table>`
            : '<p class="form-hint" style="margin-bottom:16px;">No assets assigned to this facility.</p>'
        }
        <h4 style="margin-bottom:8px;">Maintenance History (${maintenanceHistory.length})</h4>
        ${
          maintenanceHistory.length
            ? `<table class="data-table"><thead><tr><th>Request #</th><th>Issue</th><th>Category</th><th>Priority</th><th>Status</th><th>Date</th></tr></thead><tbody>
                ${maintenanceHistory.map((m) => `<tr><td><span class="code-pill">${escapeHtml(m.request_number)}</span></td><td>${escapeHtml(m.title)}</td><td>${escapeHtml(m.category_name)}</td><td>${priorityBadge(m.priority)}</td><td>${statusBadge(m.status)}</td><td>${formatDate(m.created_at)}</td></tr>`).join('')}
               </tbody></table>`
            : '<p class="form-hint">No maintenance history recorded for this facility.</p>'
        }
      `;
    } catch (err) {
      body.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
    }
  }

  async function deleteItem(id, name) {
    const ok = await confirmDialog({
      title: 'Delete Facility',
      message: `Are you sure you want to delete "${name}"? Facilities with existing assets or maintenance records cannot be deleted.`,
      confirmText: 'Delete',
      danger: true,
    });
    if (!ok) return;

    try {
      await window.MaintenixAPI.delete(`/api/facilities/${id}`);
      toast('Facility deleted.', 'success');
      await loadFacilities();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('fac-id').value;
    const payload = {
      facilityCode: document.getElementById('fac-code').value.trim(),
      status: document.getElementById('fac-status').value,
      name: document.getElementById('fac-name').value.trim(),
      facilityType: document.getElementById('fac-type').value,
      building: document.getElementById('fac-building').value.trim(),
      floor: document.getElementById('fac-floor').value.trim(),
      roomNumber: document.getElementById('fac-room').value.trim(),
      capacity: document.getElementById('fac-capacity').value,
      description: document.getElementById('fac-description').value.trim(),
    };

    try {
      if (id) {
        await window.MaintenixAPI.put(`/api/facilities/${id}`, payload);
        toast('Facility updated.', 'success');
      } else {
        await window.MaintenixAPI.post('/api/facilities', payload);
        toast('Facility created.', 'success');
      }
      closeModal('facility-modal');
      await loadFacilities();
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  document.getElementById('add-facility-btn').addEventListener('click', openAddModal);
  document.querySelectorAll('[data-close-fac]').forEach((b) => b.addEventListener('click', () => closeModal('facility-modal')));
  document.querySelectorAll('[data-close-fac-detail]').forEach((b) => b.addEventListener('click', () => closeModal('facility-detail-modal')));
  searchEl.addEventListener('input', loadFacilities);
  statusEl.addEventListener('change', loadFacilities);

  await loadFacilities();
});
