document.addEventListener('DOMContentLoaded', async () => {
  const mode = document.body.dataset.mode || 'assigned';
  const navMap = {
    assigned: { nav: 'tasks', crumb: 'Assigned Tasks', statusFilter: 'Assigned' },
    'in-progress': { nav: 'in-progress', crumb: 'In Progress', statusFilter: 'In Progress' },
    completed: { nav: 'completed', crumb: 'Completed Tasks', statusFilter: 'Resolved,Closed' },
  };
  const cfg = navMap[mode] || navMap.assigned;

  const ctx = await window.MaintenixApp.init({
    allowedRoles: ['staff'],
    activeNav: cfg.nav,
    breadcrumb: [cfg.crumb],
  });
  if (!ctx) return;

  const { escapeHtml, formatDate, statusBadge, priorityBadge, toast, renderIcons } = window.MaintenixUI;
  const searchEl = document.getElementById('filter-search');
  const priorityEl = document.getElementById('filter-priority');
  const tableWrap = document.getElementById('staff-tasks-table');

  async function loadTasks() {
    tableWrap.innerHTML = '<div class="loading-box"><div class="spinner"></div><span>Loading tasks...</span></div>';
    const params = new URLSearchParams();
    params.set('status', cfg.statusFilter);
    if (searchEl.value.trim()) params.set('search', searchEl.value.trim());
    if (priorityEl.value) params.set('priority', priorityEl.value);

    try {
      const res = await window.MaintenixAPI.get(`/api/maintenance?${params.toString()}`);
      const rows = res.data || [];

      if (!rows.length) {
        tableWrap.innerHTML = `<div class="empty-state"><h4>No tasks in this view</h4><p>Assigned or matching tasks will appear here.</p></div>`;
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
              <th>Deadline</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map((r) => {
                const isOverdue =
                  r.assignment_deadline &&
                  new Date(r.assignment_deadline) < new Date() &&
                  ['Assigned', 'In Progress'].includes(r.status);
                return `
                  <tr>
                    <td><span class="code-pill">${escapeHtml(r.request_number)}</span></td>
                    <td>
                      <strong>${escapeHtml(r.title)}</strong>
                      <div style="font-size:12px;color:var(--text-muted);">${escapeHtml(r.category_name)} &bull; Reported by ${escapeHtml(r.requester_name)}</div>
                    </td>
                    <td>
                      ${escapeHtml(r.facility_name)}
                      ${r.asset_name ? `<div style="font-size:12px;color:var(--text-muted);">${escapeHtml(r.asset_name)}</div>` : ''}
                    </td>
                    <td>${priorityBadge(r.priority)}</td>
                    <td>${statusBadge(r.status)}</td>
                    <td>
                      ${formatDate(r.assignment_deadline, true)}
                      ${isOverdue ? '<div style="font-size:11px;color:var(--danger);font-weight:600;">Overdue</div>' : ''}
                    </td>
                    <td>
                      <div style="display:flex;gap:6px;">
                        <button type="button" class="btn btn-secondary btn-sm view-req-btn" data-id="${r.id}">Open</button>
                        ${
                          r.status === 'Assigned'
                            ? `<button type="button" class="btn btn-primary btn-sm quick-start-btn" data-id="${r.id}">Start</button>`
                            : ''
                        }
                      </div>
                    </td>
                  </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      `;

      tableWrap.querySelectorAll('.view-req-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          window.MaintenixRequestModal.open(btn.dataset.id, 'staff', loadTasks);
        });
      });

      tableWrap.querySelectorAll('.quick-start-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await window.MaintenixAPI.patch(`/api/maintenance/${btn.dataset.id}/status`, {
              status: 'In Progress',
              note: 'Maintenance technician started work.',
            });
            toast('Task started and moved to In Progress.', 'success');
            await loadTasks();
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

  searchEl.addEventListener('input', loadTasks);
  priorityEl.addEventListener('change', loadTasks);

  await loadTasks();

  const urlReqId = new URLSearchParams(window.location.search).get('requestId');
  if (urlReqId) {
    window.MaintenixRequestModal.open(urlReqId, 'staff', loadTasks);
  }
});
