document.addEventListener('DOMContentLoaded', async () => {
  const ctx = await window.MaintenixApp.init({
    allowedRoles: ['employee', 'admin'],
    activeNav: 'submit-request',
    breadcrumb: ['Submit Request'],
  });
  if (!ctx) return;

  const { escapeHtml, toast } = window.MaintenixUI;
  const catSelect = document.getElementById('req-category');
  const facSelect = document.getElementById('req-facility');
  const assetSelect = document.getElementById('req-asset');
  const prioritySelect = document.getElementById('req-priority');
  const form = document.getElementById('submit-request-form');
  const submitBtn = document.getElementById('submit-btn');

  let allCategories = [];
  let allAssets = [];

  try {
    const [catRes, facRes, assetRes] = await Promise.all([
      window.MaintenixAPI.get('/api/categories/maintenance'),
      window.MaintenixAPI.get('/api/facilities'),
      window.MaintenixAPI.get('/api/assets'),
    ]);

    allCategories = catRes.data || [];
    allAssets = assetRes.data || [];

    catSelect.innerHTML =
      '<option value="">Select category...</option>' +
      allCategories
        .map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`)
        .join('');

    facSelect.innerHTML =
      '<option value="">Select facility...</option>' +
      (facRes.data || [])
        .filter((f) => f.status !== 'Inactive')
        .map(
          (f) =>
            `<option value="${f.id}">${escapeHtml(f.name)} (${escapeHtml(f.building)} • ${escapeHtml(
              f.facility_code
            )})</option>`
        )
        .join('');

    renderAssets('');
  } catch (err) {
    toast(err.message, 'error');
  }

  function renderAssets(facilityId) {
    const filtered = facilityId
      ? allAssets.filter((a) => String(a.facility_id) === String(facilityId) && a.status !== 'Retired')
      : allAssets.filter((a) => a.status !== 'Retired');

    assetSelect.innerHTML =
      '<option value="">None / General facility issue</option>' +
      filtered
        .map(
          (a) =>
            `<option value="${a.id}">${escapeHtml(a.name)} [${escapeHtml(a.asset_code)}]</option>`
        )
        .join('');
  }

  facSelect.addEventListener('change', () => {
    renderAssets(facSelect.value);
  });

  catSelect.addEventListener('change', () => {
    const chosen = allCategories.find((c) => String(c.id) === String(catSelect.value));
    if (chosen && chosen.default_priority) {
      prioritySelect.value = chosen.default_priority;
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting...';

    const fd = new FormData();
    fd.append('title', document.getElementById('req-title').value.trim());
    fd.append('categoryId', catSelect.value);
    fd.append('priority', prioritySelect.value);
    fd.append('facilityId', facSelect.value);
    if (assetSelect.value) fd.append('assetId', assetSelect.value);
    fd.append('description', document.getElementById('req-description').value.trim());

    const file = document.getElementById('req-attachment').files[0];
    if (file) fd.append('attachment', file);

    try {
      const res = await window.MaintenixAPI.post('/api/maintenance', fd);
      toast(`Request ${res.data.request_number} submitted successfully!`, 'success');
      window.location.href = '/pages/employee/requests.html';
    } catch (err) {
      toast(err.message, 'error');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit Request';
    }
  });
});
