document.addEventListener('DOMContentLoaded', async () => {
  const ctx = await window.MaintenixApp.init({
    allowedRoles: ['admin'],
    activeNav: 'assets',
    breadcrumb: ['Assets'],
  });
  if (!ctx) return;

  const { escapeHtml, formatDate, formatCurrency, statusBadge, priorityBadge, toast, confirmDialog, openModal, closeModal, renderIcons } =
    window.MaintenixUI;

  const tableWrap = document.getElementById('assets-table');
  const searchEl = document.getElementById('filter-search');
  const facFilterEl = document.getElementById('filter-facility');
  const catFilterEl = document.getElementById('filter-category');
  const statusEl = document.getElementById('filter-status');
  const form = document.getElementById('asset-form');

  let assetsCache = [];

  async function loadDropdowns() {
    const [facRes, catRes] = await Promise.all([
      window.MaintenixAPI.get('/api/facilities'),
      window.MaintenixAPI.get('/api/categories/assets'),
    ]);

    const facilities = facRes.data || [];
    const categories = catRes.data || [];

    const facOpts = facilities.map((f) => `<option value="${f.id}">${escapeHtml(f.name)} (${escapeHtml(f.facility_code)})</option>`).join('');
    const catOpts = categories.map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');

    facFilterEl.innerHTML = `<option value="">All Facilities</option>${facOpts}`;
    catFilterEl.innerHTML = `<option value="">All Categories</option>${catOpts}`;
    document.getElementById('ast-facility').innerHTML = `<option value="">Select facility...</option>${facOpts}`;
    document.getElementById('ast-category').innerHTML = `<option value="">Select category...</option>${catOpts}`;
  }

  async function loadAssets() {
    tableWrap.innerHTML = '<div class="loading-box"><div class="spinner"></div><span>Loading assets...</span></div>';
    const params = new URLSearchParams();
    if (searchEl.value.trim()) params.set('search', searchEl.value.trim());
    if (facFilterEl.value) params.set('facilityId', facFilterEl.value);
    if (catFilterEl.value) params.set('categoryId', catFilterEl.value);
    if (statusEl.value) params.set('status', statusEl.value);

    try {
      const res = await window.MaintenixAPI.get(`/api/assets?${params.toString()}`);
      assetsCache = res.data || [];

      if (!assetsCache.length) {
        tableWrap.innerHTML = '<div class="empty-state"><h4>No assets found</h4><p>Register assets to link complaints and preventive maintenance schedules.</p></div>';
        return;
      }

      tableWrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Asset &amp; Model</th>
              <th>Category</th>
              <th>Facility</th>
              <th>Condition</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${assetsCache
              .map(
                (a) => `
              <tr>
                <td><span class="code-pill">${escapeHtml(a.asset_code)}</span></td>
                <td><strong>${escapeHtml(a.name)}</strong><div style="font-size:12px;color:var(--text-muted);">${escapeHtml(a.brand_model || '—')}</div></td>
                <td>${escapeHtml(a.category_name)}</td>
                <td>${escapeHtml(a.facility_name)}</td>
                <td>${escapeHtml(a.asset_condition)}</td>
                <td>${statusBadge(a.status)}</td>
                <td>
                  <div style="display:flex;gap:6px;">
                    <button type="button" class="btn btn-secondary btn-sm view-ast-btn" data-id="${a.id}">History</button>
                    <button type="button" class="btn btn-secondary btn-sm edit-ast-btn" data-id="${a.id}">Edit</button>
                    <button type="button" class="btn btn-ghost btn-sm del-ast-btn" data-id="${a.id}" data-name="${escapeHtml(a.name)}" style="color:var(--danger);">Delete</button>
                  </div>
                </td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      `;

      tableWrap.querySelectorAll('.view-ast-btn').forEach((btn) => {
        btn.addEventListener('click', () => viewDetails(btn.dataset.id));
      });
      tableWrap.querySelectorAll('.edit-ast-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = assetsCache.find((x) => String(x.id) === String(btn.dataset.id));
          if (item) openEditModal(item);
        });
      });
      tableWrap.querySelectorAll('.del-ast-btn').forEach((btn) => {
        btn.addEventListener('click', () => deleteItem(btn.dataset.id, btn.dataset.name));
      });
      renderIcons();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function openAddModal() {
    document.getElementById('asset-modal-title').textContent = 'Register Asset';
    form.reset();
    document.getElementById('ast-id').value = '';
    openModal('asset-modal');
  }

  function openEditModal(a) {
    document.getElementById('asset-modal-title').textContent = `Edit Asset — ${a.asset_code}`;
    document.getElementById('ast-id').value = a.id;
    document.getElementById('ast-code').value = a.asset_code || '';
    document.getElementById('ast-name').value = a.name || '';
    document.getElementById('ast-category').value = a.category_id || '';
    document.getElementById('ast-facility').value = a.facility_id || '';
    document.getElementById('ast-brand').value = a.brand_model || '';
    document.getElementById('ast-serial').value = a.serial_number || '';
    document.getElementById('ast-purchase-date').value = a.purchase_date ? String(a.purchase_date).slice(0, 10) : '';
    document.getElementById('ast-warranty').value = a.warranty_expiry ? String(a.warranty_expiry).slice(0, 10) : '';
    document.getElementById('ast-cost').value = a.purchase_cost ?? '';
    document.getElementById('ast-condition').value = a.asset_condition || 'Good';
    document.getElementById('ast-status').value = a.status || 'Active';
    document.getElementById('ast-description').value = a.description || '';
    openModal('asset-modal');
  }

  async function viewDetails(id) {
    const body = document.getElementById('ast-detail-body');
    body.innerHTML = '<div class="loading-box"><div class="spinner"></div></div>';
    openModal('asset-detail-modal');
    try {
      const res = await window.MaintenixAPI.get(`/api/assets/${id}`);
      const { asset, maintenanceHistory, preventiveSchedules } = res.data;
      document.getElementById('ast-detail-title').textContent = `${asset.asset_code} — ${asset.name}`;
      body.innerHTML = `
        <div class="form-grid" style="background:var(--bg-muted);padding:12px;border-radius:8px;border:1px solid var(--border-color);margin-bottom:16px;">
          <div><div class="form-hint">Category / Brand</div><strong>${escapeHtml(asset.category_name)}</strong> (${escapeHtml(asset.brand_model || '—')})</div>
          <div><div class="form-hint">Facility</div><strong>${escapeHtml(asset.facility_name)}</strong></div>
          <div><div class="form-hint">Purchase / Warranty</div><strong>${formatDate(asset.purchase_date)}</strong> &rarr; ${formatDate(asset.warranty_expiry)}</div>
          <div><div class="form-hint">Cost / Condition</div><strong>${formatCurrency(asset.purchase_cost)}</strong> &bull; ${escapeHtml(asset.asset_condition)}</div>
        </div>
        <h4 style="margin-bottom:8px;">Maintenance History (${maintenanceHistory.length})</h4>
        ${
          maintenanceHistory.length
            ? `<table class="data-table" style="margin-bottom:16px;"><thead><tr><th>Request #</th><th>Issue</th><th>Priority</th><th>Status</th><th>Reported</th></tr></thead><tbody>
                ${maintenanceHistory.map((m) => `<tr><td><span class="code-pill">${escapeHtml(m.request_number)}</span></td><td>${escapeHtml(m.title)}</td><td>${priorityBadge(m.priority)}</td><td>${statusBadge(m.status)}</td><td>${formatDate(m.created_at)}</td></tr>`).join('')}
               </tbody></table>`
            : '<p class="form-hint" style="margin-bottom:16px;">No maintenance tickets linked to this asset.</p>'
        }
        <h4 style="margin-bottom:8px;">Preventive Maintenance Plans (${preventiveSchedules.length})</h4>
        ${
          preventiveSchedules.length
            ? `<table class="data-table"><thead><tr><th>Schedule</th><th>Title</th><th>Frequency</th><th>Next Due</th><th>Staff</th></tr></thead><tbody>
                ${preventiveSchedules.map((p) => `<tr><td><span class="code-pill">${escapeHtml(p.schedule_code)}</span></td><td>${escapeHtml(p.title)}</td><td>${escapeHtml(p.frequency)}</td><td>${formatDate(p.next_due_date)}</td><td>${escapeHtml(p.assigned_staff_name || 'Unassigned')}</td></tr>`).join('')}
               </tbody></table>`
            : '<p class="form-hint">No preventive maintenance schedules linked to this asset.</p>'
        }
      `;
    } catch (err) {
      body.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
    }
  }

  async function deleteItem(id, name) {
    const ok = await confirmDialog({
      title: 'Delete Asset',
      message: `Delete "${name}"? Assets with maintenance records cannot be deleted and should be marked Retired.`,
      confirmText: 'Delete',
      danger: true,
    });
    if (!ok) return;

    try {
      await window.MaintenixAPI.delete(`/api/assets/${id}`);
      toast('Asset deleted.', 'success');
      await loadAssets();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('ast-id').value;
    const payload = {
      assetCode: document.getElementById('ast-code').value.trim(),
      name: document.getElementById('ast-name').value.trim(),
      categoryId: document.getElementById('ast-category').value,
      facilityId: document.getElementById('ast-facility').value,
      brandModel: document.getElementById('ast-brand').value.trim(),
      serialNumber: document.getElementById('ast-serial').value.trim(),
      purchaseDate: document.getElementById('ast-purchase-date').value || null,
      warrantyExpiry: document.getElementById('ast-warranty').value || null,
      purchaseCost: document.getElementById('ast-cost').value || null,
      assetCondition: document.getElementById('ast-condition').value,
      status: document.getElementById('ast-status').value,
      description: document.getElementById('ast-description').value.trim(),
    };

    try {
      if (id) {
        await window.MaintenixAPI.put(`/api/assets/${id}`, payload);
        toast('Asset updated.', 'success');
      } else {
        await window.MaintenixAPI.post('/api/assets', payload);
        toast('Asset registered.', 'success');
      }
      closeModal('asset-modal');
      await loadAssets();
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  document.getElementById('add-asset-btn').addEventListener('click', openAddModal);
  document.querySelectorAll('[data-close-asset]').forEach((b) => b.addEventListener('click', () => closeModal('asset-modal')));
  document.querySelectorAll('[data-close-ast-detail]').forEach((b) => b.addEventListener('click', () => closeModal('asset-detail-modal')));

  searchEl.addEventListener('input', loadAssets);
  facFilterEl.addEventListener('change', loadAssets);
  catFilterEl.addEventListener('change', loadAssets);
  statusEl.addEventListener('change', loadAssets);

  await loadDropdowns();
  await loadAssets();
});
