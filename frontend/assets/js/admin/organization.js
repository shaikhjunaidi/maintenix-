document.addEventListener('DOMContentLoaded', async () => {
  const ctx = await window.MaintenixApp.init({
    allowedRoles: ['admin'],
    activeNav: 'organization',
    breadcrumb: ['Organization'],
  });
  if (!ctx) return;

  const { escapeHtml, toast } = window.MaintenixUI;
  const form = document.getElementById('org-form');
  const preview = document.getElementById('org-logo-preview');

  function populate(org) {
    document.getElementById('org-name').value = org.name || '';
    document.getElementById('org-type').value = org.type || 'College';
    document.getElementById('org-address').value = org.address || '';
    document.getElementById('org-city').value = org.city || '';
    document.getElementById('org-state').value = org.state || '';
    document.getElementById('org-postal').value = org.postal_code || '';
    document.getElementById('org-country').value = org.country || '';
    document.getElementById('org-phone').value = org.phone || '';
    document.getElementById('org-email').value = org.email || '';
    document.getElementById('org-website').value = org.website || '';
    if (org.logo_path) {
      preview.innerHTML = `<img src="/api/uploads/${encodeURIComponent(org.logo_path)}" alt="${escapeHtml(org.name)} logo" style="height:56px;border-radius:6px;border:1px solid var(--border-color);" />`;
    } else {
      preview.innerHTML = '';
    }
  }

  try {
    const res = await window.MaintenixAPI.get('/api/organization');
    populate(res.data);
  } catch (err) {
    toast(err.message, 'error');
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append('name', document.getElementById('org-name').value.trim());
    fd.append('type', document.getElementById('org-type').value);
    fd.append('address', document.getElementById('org-address').value.trim());
    fd.append('city', document.getElementById('org-city').value.trim());
    fd.append('state', document.getElementById('org-state').value.trim());
    fd.append('postalCode', document.getElementById('org-postal').value.trim());
    fd.append('country', document.getElementById('org-country').value.trim());
    fd.append('phone', document.getElementById('org-phone').value.trim());
    fd.append('email', document.getElementById('org-email').value.trim());
    fd.append('website', document.getElementById('org-website').value.trim());
    const logoFile = document.getElementById('org-logo').files[0];
    if (logoFile) fd.append('logo', logoFile);

    try {
      const res = await window.MaintenixAPI.put('/api/organization', fd);
      populate(res.data);
      toast('Organization profile updated.', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  });
});
