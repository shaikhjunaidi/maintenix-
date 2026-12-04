document.addEventListener('DOMContentLoaded', async () => {
  const role = window.location.pathname.includes('/admin/')
    ? 'admin'
    : window.location.pathname.includes('/staff/')
    ? 'staff'
    : 'employee';

  const ctx = await window.MaintenixApp.init({
    allowedRoles: [role],
    activeNav: 'notifications',
    breadcrumb: ['Notifications'],
  });
  if (ctx) {
    await window.MaintenixNotifications.mount(role);
  }
});
