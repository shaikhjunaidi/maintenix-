window.MaintenixApp = (function () {
  const NAV_BY_ROLE = {
    admin: [
      { key: 'dashboard', label: 'Dashboard', href: '/pages/admin/dashboard.html', icon: 'layout-dashboard' },
      { key: 'organization', label: 'Organization', href: '/pages/admin/organization.html', icon: 'building-2' },
      { key: 'facilities', label: 'Facilities', href: '/pages/admin/facilities.html', icon: 'map-pin' },
      { key: 'assets', label: 'Assets', href: '/pages/admin/assets.html', icon: 'cpu' },
      { key: 'requests', label: 'Maintenance Requests', href: '/pages/admin/requests.html', icon: 'wrench' },
      { key: 'staff', label: 'Staff Management', href: '/pages/admin/staff.html', icon: 'users' },
      { key: 'assignments', label: 'Task Assignments', href: '/pages/admin/assignments.html', icon: 'clipboard-check' },
      { key: 'preventive', label: 'Preventive Maintenance', href: '/pages/admin/preventive.html', icon: 'calendar-clock' },
      { key: 'reports', label: 'Reports', href: '/pages/admin/reports.html', icon: 'bar-chart-3' },
      { key: 'notifications', label: 'Notifications', href: '/pages/admin/notifications.html', icon: 'bell' },
      { key: 'activity-logs', label: 'Activity Logs', href: '/pages/admin/activity-logs.html', icon: 'scroll-text' },
      { key: 'settings', label: 'Settings', href: '/pages/admin/settings.html', icon: 'settings' },
    ],
    employee: [
      { key: 'dashboard', label: 'Dashboard', href: '/pages/employee/dashboard.html', icon: 'layout-dashboard' },
      { key: 'submit-request', label: 'Submit Request', href: '/pages/employee/submit-request.html', icon: 'plus-circle' },
      { key: 'requests', label: 'My Requests', href: '/pages/employee/requests.html', icon: 'clipboard-list' },
      { key: 'notifications', label: 'Notifications', href: '/pages/employee/notifications.html', icon: 'bell' },
      { key: 'profile', label: 'My Profile', href: '/pages/employee/profile.html', icon: 'user-cog' },
    ],
    staff: [
      { key: 'dashboard', label: 'Dashboard', href: '/pages/staff/dashboard.html', icon: 'layout-dashboard' },
      { key: 'tasks', label: 'Assigned Tasks', href: '/pages/staff/tasks.html', icon: 'clipboard-list' },
      { key: 'in-progress', label: 'In Progress', href: '/pages/staff/in-progress.html', icon: 'hammer' },
      { key: 'completed', label: 'Completed Tasks', href: '/pages/staff/completed.html', icon: 'check-circle-2' },
      { key: 'preventive', label: 'Preventive Maintenance', href: '/pages/staff/preventive.html', icon: 'calendar-clock' },
      { key: 'notifications', label: 'Notifications', href: '/pages/staff/notifications.html', icon: 'bell' },
      { key: 'profile', label: 'My Profile', href: '/pages/staff/profile.html', icon: 'user-cog' },
    ],
  };

  const ROLE_HOME = {
    admin: '/pages/admin/dashboard.html',
    employee: '/pages/employee/dashboard.html',
    staff: '/pages/staff/dashboard.html',
  };

  async function init({ allowedRoles, activeNav, breadcrumb }) {
    const res = await window.MaintenixAPI.get('/api/auth/me');
    const { user, organization, unreadNotifications, csrfToken } = res.data;
    window.MaintenixAPI.setCsrfToken(csrfToken);

    if (allowedRoles && !allowedRoles.includes(user.role)) {
      window.location.href = ROLE_HOME[user.role] || '/index.html';
      return null;
    }

    renderShell({ user, organization, unreadNotifications, activeNav, breadcrumb });
    window.MaintenixUI.renderIcons();
    return { user, organization, unreadNotifications };
  }

  function renderShell({ user, organization, unreadNotifications, activeNav, breadcrumb }) {
    const sidebarEl = document.getElementById('app-sidebar');
    const topbarEl = document.getElementById('app-topbar');
    const navItems = NAV_BY_ROLE[user.role] || [];
    const notifHref = `/pages/${user.role}/notifications.html`;
    const escapeHtml = window.MaintenixUI.escapeHtml;

    if (sidebarEl) {
      sidebarEl.innerHTML = `
        <div class="sidebar-brand">
          <div class="brand-lockup">
            <div class="brand-mark">M</div>
            <div>
              <div class="brand-name">Maintenix</div>
              <div class="brand-sub">${escapeHtml(organization?.name || 'Operations Suite')}</div>
            </div>
          </div>
        </div>
        <nav class="sidebar-nav" aria-label="Main Navigation">
          <div class="nav-section-label">${escapeHtml(user.roleDisplay)}</div>
          ${navItems
            .map(
              (item) => `
            <a href="${item.href}" class="nav-item ${item.key === activeNav ? 'active' : ''}">
              <i data-lucide="${item.icon}"></i>
              <span>${escapeHtml(item.label)}</span>
              ${
                item.key === 'notifications' && unreadNotifications > 0
                  ? `<span class="nav-badge">${unreadNotifications}</span>`
                  : ''
              }
            </a>`
            )
            .join('')}
        </nav>
        <div class="sidebar-footer">
          <button type="button" class="nav-item" id="sidebar-logout-btn">
            <i data-lucide="log-out"></i>
            <span>Logout</span>
          </button>
        </div>
      `;
    }

    if (topbarEl) {
      const crumbs = ['Maintenix', user.roleDisplay, ...(breadcrumb || [])]
        .map((c, idx, arr) =>
          idx === arr.length - 1 ? `<strong>${escapeHtml(c)}</strong>` : `<span>${escapeHtml(c)}</span>`
        )
        .join(' <span>/</span> ');

      topbarEl.innerHTML = `
        <div class="topbar-left">
          <button type="button" class="mobile-menu-btn" id="mobile-menu-btn" aria-label="Open menu">
            <i data-lucide="menu"></i>
          </button>
          <div class="breadcrumbs">${crumbs}</div>
        </div>
        <div class="topbar-right">
          <a href="${notifHref}" class="icon-btn" title="Notifications" aria-label="Notifications">
            <i data-lucide="bell"></i>
            ${unreadNotifications > 0 ? `<span class="notif-dot">${unreadNotifications}</span>` : ''}
          </a>
          <div class="user-pill">
            <div class="user-avatar">${escapeHtml(window.MaintenixUI.getInitials(user.fullName))}</div>
            <div class="user-meta">
              <span class="user-name">${escapeHtml(user.fullName)}</span>
              <span class="user-role">${escapeHtml(user.employeeCode)}</span>
            </div>
          </div>
        </div>
      `;
    }

    const overlay = document.getElementById('sidebar-overlay');
    const menuBtn = document.getElementById('mobile-menu-btn');
    if (menuBtn && sidebarEl && overlay) {
      menuBtn.addEventListener('click', () => {
        sidebarEl.classList.toggle('open');
        overlay.classList.toggle('open');
      });
      overlay.addEventListener('click', () => {
        sidebarEl.classList.remove('open');
        overlay.classList.remove('open');
      });
    }

    const logoutBtn = document.getElementById('sidebar-logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', async () => {
        try {
          await window.MaintenixAPI.post('/api/auth/logout', {});
        } catch (_) {
          // Proceed to login even if session already expired
        }
        window.location.href = '/index.html';
      });
    }
  }

  return {
    init,
    ROLE_HOME,
  };
})();
