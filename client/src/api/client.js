const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const headers = { ...(options.headers || {}) };

  if (STATE_CHANGING_METHODS.has(method)) {
    headers['X-Requested-With'] = 'campuspass';
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
  }

  let response;
  try {
    response = await fetch(path, {
      ...options,
      method,
      headers,
      credentials: 'include',
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch (_networkErr) {
    throw new ApiError(0, 'NETWORK_ERROR', 'Unable to reach the server. Check your connection.');
  }

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('image/svg+xml') || contentType.includes('text/csv')) {
    const text = await response.text();
    if (!response.ok) {
      throw new ApiError(response.status, 'REQUEST_FAILED', 'Request failed');
    }
    return text;
  }

  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    const isProxyDown = !data && [500, 502, 503, 504].includes(response.status);
    const code = data?.error?.code || (isProxyDown ? 'API_UNAVAILABLE' : 'REQUEST_FAILED');
    const message =
      data?.error?.message ||
      (isProxyDown
        ? 'Cannot reach the API server. Make sure the backend is running on port 3000.'
        : `Request failed (${response.status})`);
    throw new ApiError(response.status, code, message);
  }

  return data;
}

export const api = {
  get: (path) => request(path, { method: 'GET' }),
  post: (path, body) => request(path, { method: 'POST', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  delete: (path) => request(path, { method: 'DELETE' }),
};
