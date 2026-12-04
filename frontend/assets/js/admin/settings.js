document.addEventListener('DOMContentLoaded', async () => {
  const ctx = await window.MaintenixApp.init({
    allowedRoles: ['admin'],
    activeNav: 'settings',
    breadcrumb: ['Settings'],
  });
  if (!ctx) return;

  window.MaintenixProfile.mount(ctx.user);

  const { escapeHtml, statusBadge, toast, confirmDialog, openModal, closeModal, renderIcons } =
    window.MaintenixUI;

  async function loadSettings() {
    try {
      const res = await window.MaintenixAPI.get('/api/organization/settings');
      const map = new Map((res.data || []).map((s) => [s.setting_key, s.setting_value]));
      document.getElementById('set-auto-approve').value = map.get('auto_approve_requests') || 'false';
      document.getElementById('set-pm-days').value = map.get('preventive_reminder_days') || '7';
      document.getElementById('set-currency').value = map.get('default_currency') || 'INR';
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function loadCategories() {
    const [mRes, aRes] = await Promise.all([
      window.MaintenixAPI.get('/api/categories/maintenance?includeInactive=true'),
      window.MaintenixAPI.get('/api/categories/assets?includeInactive=true'),
    ]);

    const mWrap = document.getElementById('maint-cat-table');
    mWrap.innerHTML = `
      <table class="data-table">
        <thead><tr><th>Name</th><th>Default Priority</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>
          ${(mRes.data || [])
            .map(
              (c) => `
            <tr>
              <td><strong>${escapeHtml(c.name)}</strong><div style="font-size:12px;color:var(--text-muted);">${escapeHtml(c.description || '')}</div></td>
              <td>${escapeHtml(c.default_priority)}</td>
              <td>${statusBadge(c.is_active ? 'Active' : 'Inactive')}</td>
              <td><button type="button" class="btn btn-ghost btn-sm del-cat-btn" data-kind="maintenance" data-id="${c.id}" style="color:var(--danger);">Remove</button></td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>
    `;

    const aWrap = document.getElementById('asset-cat-table');
    aWrap.innerHTML = `
      <table class="data-table">
        <thead><tr><th>Name</th><th>Assets</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>
          ${(aRes.data || [])
            .map(
              (c) => `
            <tr>
              <td><strong>${escapeHtml(c.name)}</strong><div style="font-size:12px;color:var(--text-muted);">${escapeHtml(c.description || '')}</div></td>
              <td class="tabular-nums">${c.asset_count}</td>
              <td>${statusBadge(c.is_active ? 'Active' : 'Inactive')}</td>
              <td><button type="button" class="btn btn-ghost btn-sm del-cat-btn" data-kind="assets" data-id="${c.id}" style="color:var(--danger);">Remove</button></td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>
    `;

    document.querySelectorAll('.del-cat-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ok = await confirmDialog({
          title: 'Remove Category',
          message: 'Delete or deactivate this category?',
          confirmText: 'Remove',
          danger: true,
        });
        if (!ok) return;
        try {
          const res = await window.MaintenixAPI.delete(`/api/categories/${btn.dataset.kind}/${btn.dataset.id}`);
          toast(res.message || 'Category removed.', 'success');
          await loadCategories();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });

    renderIcons();
  }

  document.getElementById('settings-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await window.MaintenixAPI.put('/api/organization/settings', {
        settings: [
          {
            settingKey: 'auto_approve_requests',
            settingValue: document.getElementById('set-auto-approve').value,
            settingGroup: 'workflow',
          },
          {
            settingKey: 'preventive_reminder_days',
            settingValue: document.getElementById('set-pm-days').value,
            settingGroup: 'notifications',
          },
          {
            settingKey: 'default_currency',
            settingValue: document.getElementById('set-currency').value.trim() || 'INR',
            settingGroup: 'general',
          },
        ],
      });
      toast('Settings saved.', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  document.getElementById('add-mcat-btn').addEventListener('click', () => {
    document.getElementById('cat-form').reset();
    document.getElementById('cat-kind').value = 'maintenance';
    document.getElementById('cat-modal-title').textContent = 'Add Maintenance Category';
    document.getElementById('cat-priority-wrap').style.display = 'flex';
    openModal('cat-modal');
  });

  document.getElementById('add-acat-btn').addEventListener('click', () => {
    document.getElementById('cat-form').reset();
    document.getElementById('cat-kind').value = 'assets';
    document.getElementById('cat-modal-title').textContent = 'Add Asset Category';
    document.getElementById('cat-priority-wrap').style.display = 'none';
    openModal('cat-modal');
  });

  document.querySelectorAll('[data-close-cat]').forEach((b) =>
    b.addEventListener('click', () => closeModal('cat-modal'))
  );

  document.getElementById('cat-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const kind = document.getElementById('cat-kind').value;
    const payload = {
      name: document.getElementById('cat-name').value.trim(),
      description: document.getElementById('cat-desc').value.trim(),
    };
    if (kind === 'maintenance') {
      payload.defaultPriority = document.getElementById('cat-priority').value;
    }

    try {
      await window.MaintenixAPI.post(`/api/categories/${kind}`, payload);
      toast('Category created.', 'success');
      closeModal('cat-modal');
      await loadCategories();
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  await Promise.all([loadSettings(), loadCategories()]);
});
