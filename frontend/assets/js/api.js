window.MaintenixAPI = (function () {
  let csrfToken = null;

  function setCsrfToken(token) {
    csrfToken = token || null;
  }

  function getCsrfToken() {
    return csrfToken;
  }

  async function request(url, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const isFormData = options.body instanceof FormData;

    const headers = new Headers(options.headers || {});
    if (!isFormData && options.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && csrfToken) {
      headers.set('X-CSRF-Token', csrfToken);
    }

    const response = await fetch(url, {
      ...options,
      method,
      headers,
      credentials: 'same-origin',
    });

    const contentType = response.headers.get('content-type') || '';
    let payload = null;
    if (contentType.includes('application/json')) {
      payload = await response.json();
    } else {
      payload = await response.text();
    }

    if (!response.ok) {
      if (response.status === 401 && !url.includes('/api/auth/login')) {
        window.location.href = '/index.html';
        throw new Error('Session expired. Redirecting to sign in...');
      }
      const message =
        (payload && typeof payload === 'object' && payload.message) ||
        `Request failed with status ${response.status}`;
      const error = new Error(message);
      error.status = response.status;
      error.details = payload && payload.errors ? payload.errors : null;
      throw error;
    }

    return payload;
  }

  return {
    setCsrfToken,
    getCsrfToken,
    get: (url) => request(url, { method: 'GET' }),
    post: (url, body) =>
      request(url, {
        method: 'POST',
        body: body instanceof FormData ? body : JSON.stringify(body || {}),
      }),
    put: (url, body) =>
      request(url, {
        method: 'PUT',
        body: body instanceof FormData ? body : JSON.stringify(body || {}),
      }),
    patch: (url, body) =>
      request(url, {
        method: 'PATCH',
        body: body instanceof FormData ? body : JSON.stringify(body || {}),
      }),
    delete: (url) => request(url, { method: 'DELETE' }),
  };
})();
