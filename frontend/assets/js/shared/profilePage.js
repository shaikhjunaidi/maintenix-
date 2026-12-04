document.addEventListener('DOMContentLoaded', async () => {
  const role = window.location.pathname.includes('/staff/') ? 'staff' : 'employee';
  const ctx = await window.MaintenixApp.init({
    allowedRoles: [role],
    activeNav: 'profile',
    breadcrumb: ['My Profile'],
  });
  if (ctx) {
    window.MaintenixProfile.mount(ctx.user);
  }
});
