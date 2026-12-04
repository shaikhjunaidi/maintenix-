document.addEventListener('DOMContentLoaded', async () => {
  const form = document.getElementById('login-form');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');
  const errorBox = document.getElementById('login-error');
  const submitBtn = document.getElementById('login-submit');

  // Check if user already has a valid session
  try {
    const res = await fetch('/api/auth/me', { credentials: 'same-origin' });
    if (res.ok) {
      const json = await res.json();
      const role = json?.data?.user?.role;
      if (role && window.MaintenixApp.ROLE_HOME[role]) {
        window.location.href = window.MaintenixApp.ROLE_HOME[role];
        return;
      }
    }
  } catch (_) {
    // Not signed in
  }

  document.querySelectorAll('.demo-fill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      emailInput.value = btn.dataset.email;
      passwordInput.value = btn.dataset.password;
      errorBox.style.display = 'none';
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorBox.style.display = 'none';
    submitBtn.disabled = true;
    submitBtn.textContent = 'Signing in...';

    try {
      const payload = await window.MaintenixAPI.post('/api/auth/login', {
        email: emailInput.value.trim(),
        password: passwordInput.value,
      });

      const role = payload?.data?.user?.role;
      window.location.href = window.MaintenixApp.ROLE_HOME[role] || '/index.html';
    } catch (err) {
      errorBox.textContent = err.message || 'Sign in failed. Please check your credentials.';
      errorBox.style.display = 'flex';
      submitBtn.disabled = false;
      submitBtn.textContent = 'Sign In';
    }
  });
});
