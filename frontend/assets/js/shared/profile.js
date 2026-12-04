window.MaintenixProfile = (function () {
  const { toast } = window.MaintenixUI;

  function mount(user) {
    const profileForm = document.getElementById('profile-form');
    const passwordForm = document.getElementById('password-form');

    if (profileForm) {
      document.getElementById('prof-code').value = user.employeeCode || '';
      document.getElementById('prof-email').value = user.email || '';
      document.getElementById('prof-role').value = user.roleDisplay || user.role || '';
      document.getElementById('prof-name').value = user.fullName || '';
      document.getElementById('prof-phone').value = user.phone || '';
      document.getElementById('prof-department').value = user.department || '';
      document.getElementById('prof-designation').value = user.designation || '';
      const specEl = document.getElementById('prof-specialization');
      if (specEl) specEl.value = user.specialization || '';

      profileForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await window.MaintenixAPI.put('/api/auth/profile', {
            fullName: document.getElementById('prof-name').value.trim(),
            phone: document.getElementById('prof-phone').value.trim(),
            department: document.getElementById('prof-department').value.trim(),
            designation: document.getElementById('prof-designation').value.trim(),
            specialization: specEl ? specEl.value.trim() : null,
          });
          toast('Profile updated successfully.', 'success');
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    }

    if (passwordForm) {
      passwordForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const currentPassword = document.getElementById('cur-password').value;
        const newPassword = document.getElementById('new-password').value;
        const confirmPassword = document.getElementById('confirm-password').value;

        if (newPassword !== confirmPassword) {
          toast('New passwords do not match.', 'error');
          return;
        }

        try {
          await window.MaintenixAPI.post('/api/auth/change-password', {
            currentPassword,
            newPassword,
          });
          toast('Password changed successfully.', 'success');
          passwordForm.reset();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    }
  }

  return { mount };
})();
