document.addEventListener('DOMContentLoaded', async () => {
  const ctx = await window.MaintenixApp.init({
    allowedRoles: ['admin'],
    activeNav: 'staff',
    breadcrumb: ['Staff Management'],
  });
  if (!ctx) return;

  const { escapeHtml, formatDate, statusBadge, toast, confirmDialog, openModal, closeModal, renderIcons } =
    window.MaintenixUI;

  const tableWrap = document.getElementById('users-table');
  const searchEl = document.getElementById('filter-search');
  const roleEl = document.getElementById('filter-role');
  const statusEl = document.getElementById('filter-status');
  const form = document.getElementById('user-form');

  let usersCache = [];

  async function loadUsers() {
    tableWrap.innerHTML = '<div class="loading-box"><div class="spinner"></div><span>Loading users...</span></div>';
    const params = new URLSearchParams();
    if (searchEl.value.trim()) params.set('search', searchEl.value.trim());
    if (roleEl.value) params.set('role', roleEl.value);
    if (statusEl.value) params.set('status', statusEl.value);

    try {
      const res = await window.MaintenixAPI.get(`/api/users?${params.toString()}`);
      usersCache = res.data || [];

      if (!usersCache.length) {
        tableWrap.innerHTML = '<div class="empty-state"><h4>No users found</h4></div>';
        return;
      }

      tableWrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>User</th>
              <th>Role</th>
              <th>Department / Specialization</th>
              <th>Workload</th>
              <th>Status</th>
              <th>Last Login</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${usersCache
              .map(
                (u) => `
              <tr>
                <td><span class="code-pill">${escapeHtml(u.employee_code)}</span></td>
                <td>
                  <strong>${escapeHtml(u.full_name)}</strong>
                  <div style="font-size:12px;color:var(--text-muted);">${escapeHtml(u.email)}</div>
                </td>
                <td>${escapeHtml(u.role_display)}</td>
                <td>
                  ${escapeHtml(u.department || '—')}
                  ${u.specialization ? `<div style="font-size:12px;color:var(--text-muted);">${escapeHtml(u.specialization)}</div>` : ''}
                </td>
                <td class="tabular-nums">
                  ${u.role === 'staff' ? `${u.active_tasks} active / ${u.completed_tasks} done` : '—'}
                </td>
                <td>${statusBadge(u.is_active ? 'Active' : 'Inactive')}</td>
                <td>${formatDate(u.last_login_at, true)}</td>
                <td>
                  <div style="display:flex;gap:6px;">
                    <button type="button" class="btn btn-secondary btn-sm edit-usr-btn" data-id="${u.id}">Edit</button>
                    ${
                      u.id !== ctx.user.id
                        ? `<button type="button" class="btn btn-ghost btn-sm toggle-usr-btn" data-id="${u.id}" data-active="${u.is_active ? '1' : '0'}" data-name="${escapeHtml(u.full_name)}">${u.is_active ? 'Deactivate' : 'Activate'}</button>`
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

      tableWrap.querySelectorAll('.edit-usr-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = usersCache.find((x) => String(x.id) === String(btn.dataset.id));
          if (item) openEditModal(item);
        });
      });

      tableWrap.querySelectorAll('.toggle-usr-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const nextActive = btn.dataset.active !== '1';
          const ok = await confirmDialog({
            title: `${nextActive ? 'Activate' : 'Deactivate'} User`,
            message: `Are you sure you want to ${nextActive ? 'activate' : 'deactivate'} ${btn.dataset.name}?`,
            confirmText: nextActive ? 'Activate' : 'Deactivate',
            danger: !nextActive,
          });
          if (!ok) return;

          try {
            await window.MaintenixAPI.patch(`/api/users/${btn.dataset.id}/status`, { isActive: nextActive });
            toast(`User ${nextActive ? 'activated' : 'deactivated'}.`, 'success');
            await loadUsers();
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

  function openAddModal() {
    document.getElementById('user-modal-title').textContent = 'Add User';
    form.reset();
    document.getElementById('usr-id').value = '';
    document.getElementById('usr-password').required = true;
    document.getElementById('usr-pw-req').style.display = 'inline';
    document.getElementById('usr-pw-hint').textContent = 'Min 8 chars with at least one letter and one number.';
    openModal('user-modal');
  }

  function openEditModal(u) {
    document.getElementById('user-modal-title').textContent = `Edit User — ${u.employee_code}`;
    document.getElementById('usr-id').value = u.id;
    document.getElementById('usr-role').value = u.role;
    document.getElementById('usr-code').value = u.employee_code || '';
    document.getElementById('usr-name').value = u.full_name || '';
    document.getElementById('usr-email').value = u.email || '';
    document.getElementById('usr-password').value = '';
    document.getElementById('usr-password').required = false;
    document.getElementById('usr-pw-req').style.display = 'none';
    document.getElementById('usr-pw-hint').textContent = 'Leave blank to keep existing password.';
    document.getElementById('usr-phone').value = u.phone || '';
    document.getElementById('usr-department').value = u.department || '';
    document.getElementById('usr-designation').value = u.designation || '';
    document.getElementById('usr-specialization').value = u.specialization || '';
    openModal('user-modal');
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('usr-id').value;
    const payload = {
      role: document.getElementById('usr-role').value,
      employeeCode: document.getElementById('usr-code').value.trim(),
      fullName: document.getElementById('usr-name').value.trim(),
      email: document.getElementById('usr-email').value.trim(),
      password: document.getElementById('usr-password').value,
      phone: document.getElementById('usr-phone').value.trim(),
      department: document.getElementById('usr-department').value.trim(),
      designation: document.getElementById('usr-designation').value.trim(),
      specialization: document.getElementById('usr-specialization').value.trim(),
    };

    try {
      if (id) {
        await window.MaintenixAPI.put(`/api/users/${id}`, payload);
        toast('User updated successfully.', 'success');
      } else {
        await window.MaintenixAPI.post('/api/users', payload);
        toast('User created successfully.', 'success');
      }
      closeModal('user-modal');
      await loadUsers();
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  document.getElementById('add-user-btn').addEventListener('click', openAddModal);
  document.querySelectorAll('[data-close-user]').forEach((b) => b.addEventListener('click', () => closeModal('user-modal')));
  searchEl.addEventListener('input', loadUsers);
  roleEl.addEventListener('change', loadUsers);
  statusEl.addEventListener('change', loadUsers);

  await loadUsers();
});
