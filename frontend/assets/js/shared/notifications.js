window.MaintenixNotifications = (function () {
  const { escapeHtml, formatDate, statusBadge, toast, renderIcons } = window.MaintenixUI;

  async function mount(role) {
    const container = document.getElementById('notifications-list');
    const filterSelect = document.getElementById('notif-filter');
    const markAllBtn = document.getElementById('mark-all-read-btn');

    const requestPageMap = {
      admin: '/pages/admin/requests.html',
      employee: '/pages/employee/requests.html',
      staff: '/pages/staff/tasks.html',
    };

    async function load() {
      container.innerHTML = '<div class="loading-box"><div class="spinner"></div><span>Loading notifications...</span></div>';
      try {
        const unreadOnly = filterSelect?.value === 'unread';
        const res = await window.MaintenixAPI.get(`/api/notifications${unreadOnly ? '?unreadOnly=true' : ''}`);
        const { notifications } = res.data;

        if (!notifications.length) {
          container.innerHTML = `
            <div class="empty-state">
              <i data-lucide="bell-off" style="width:32px;height:32px;"></i>
              <h4>No notifications found</h4>
              <p>You are all caught up.</p>
            </div>
          `;
          renderIcons();
          return;
        }

        container.innerHTML = `
          <div style="display:flex;flex-direction:column;">
            ${notifications
              .map(
                (n) => `
              <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:14px;padding:14px 18px;border-bottom:1px solid var(--border-color);background:${
                n.is_read ? 'transparent' : 'var(--primary-soft)'
              };">
                <div style="min-width:0;flex:1;">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:3px;">
                    <strong style="font-size:14px;">${escapeHtml(n.title)}</strong>
                    ${!n.is_read ? '<span class="badge badge-assigned">Unread</span>' : ''}
                    ${n.request_status ? statusBadge(n.request_status) : ''}
                  </div>
                  <p style="color:var(--text-secondary);font-size:13.5px;">${escapeHtml(n.message)}</p>
                  <div style="font-size:12px;color:var(--text-muted);margin-top:5px;">
                    ${formatDate(n.created_at, true)}
                    ${
                      n.related_request_id
                        ? ` &bull; <a href="${requestPageMap[role]}?requestId=${n.related_request_id}">View Request ${escapeHtml(
                            n.request_number || `#${n.related_request_id}`
                          )}</a>`
                        : ''
                    }
                  </div>
                </div>
                ${
                  !n.is_read
                    ? `<button type="button" class="btn btn-secondary btn-sm mark-read-btn" data-id="${n.id}">Mark Read</button>`
                    : ''
                }
              </div>`
              )
              .join('')}
          </div>
        `;

        container.querySelectorAll('.mark-read-btn').forEach((btn) => {
          btn.addEventListener('click', async () => {
            try {
              await window.MaintenixAPI.patch(`/api/notifications/${btn.dataset.id}/read`, {});
              toast('Notification marked as read.', 'success');
              await load();
            } catch (err) {
              toast(err.message, 'error');
            }
          });
        });
        renderIcons();
      } catch (err) {
        container.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
      }
    }

    filterSelect?.addEventListener('change', load);
    markAllBtn?.addEventListener('click', async () => {
      try {
        await window.MaintenixAPI.patch('/api/notifications/read-all', {});
        toast('All notifications marked as read.', 'success');
        await load();
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    await load();
  }

  return { mount };
})();
