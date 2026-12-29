const SkillSwapAPI = (() => {
  async function request(endpoint, options = {}) {
    const { suppressAuthRedirect = false, ...fetchOptions } = options;
    const headers = { ...(fetchOptions.headers || {}) };

    if (!(fetchOptions.body instanceof FormData) && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(`/api${endpoint}`, {
      ...fetchOptions,
      headers,
      credentials: 'include',
    });

    const payload = await response.json().catch(() => ({
      success: false,
      message: `HTTP ${response.status}`,
      data: null,
    }));

    if (!response.ok || !payload.success) {
      if (
        response.status === 401 &&
        !suppressAuthRedirect &&
        !endpoint.startsWith('/auth/login') &&
        !endpoint.startsWith('/auth/register')
      ) {
        if (!window.location.pathname.endsWith('/login.html')) {
          window.location.href = '/login.html';
        }
      }
      const err = new Error(payload.message || 'Request failed');
      err.status = response.status;
      err.data = payload.data;
      throw err;
    }

    return payload;
  }

  async function download(endpoint, fallbackFilename) {
    const response = await fetch(`/api${endpoint}`, {
      credentials: 'include',
    });

    if (!response.ok) {
      if (response.status === 401 && !window.location.pathname.endsWith('/login.html')) {
        window.location.href = '/login.html';
      }
      const errBody = await response.json().catch(() => ({}));
      throw new Error(errBody.message || `Download failed (${response.status})`);
    }

    const blob = await response.blob();
    const disposition = response.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="?([^"]+)"?/i);
    const filename = match ? match[1] : fallbackFilename;

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function logout() {
    try {
      await request('/auth/logout', { method: 'POST', suppressAuthRedirect: true });
    } catch {
      // Ignore network errors on logout redirect
    }
    window.location.href = '/login.html';
  }

  return {
    request,
    download,
    logout,
  };
})();
