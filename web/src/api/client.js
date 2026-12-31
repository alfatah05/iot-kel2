const TOKEN_KEY = 'iot_session_token';
const USER_KEY = 'iot_session_user';

export function getToken() {
  return sessionStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(t) {
  const v = (t || '').trim();
  if (v) sessionStorage.setItem(TOKEN_KEY, v);
  else sessionStorage.removeItem(TOKEN_KEY);
}

export function getStoredUser() {
  try {
    return JSON.parse(sessionStorage.getItem(USER_KEY) || 'null');
  } catch {
    return null;
  }
}

export function setStoredUser(u) {
  if (u) sessionStorage.setItem(USER_KEY, JSON.stringify(u));
  else sessionStorage.removeItem(USER_KEY);
}

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const t = getToken();
    if (t) headers.Authorization = `Bearer ${t}`;
  }
  const r = await fetch(path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  if (!r.ok) {
    const err = new Error(data?.err || `HTTP ${r.status}`);
    err.status = r.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  health: () => request('/api/health', { auth: false }),
  login: (email, password) =>
    request('/api/auth/login', { method: 'POST', body: { email, password }, auth: false }),
  register: (email, password, displayName) =>
    request('/api/auth/register', {
      method: 'POST',
      body: { email, password, displayName },
      auth: false,
    }),
  me: () => request('/api/auth/me'),
  settings: () => request('/api/settings'),
  saveSettings: (body) => request('/api/settings', { method: 'PUT', body }),
  nodes: () => request('/api/nodes'),
  node: (id) => request(`/api/nodes/${encodeURIComponent(id)}`),
  cmd: (id, body) => request(`/api/nodes/${encodeURIComponent(id)}/cmd`, { method: 'POST', body }),
  config: (id, body) => request(`/api/nodes/${encodeURIComponent(id)}/config`, { method: 'PUT', body }),
  renameNode: (id, name) =>
    request(`/api/nodes/${encodeURIComponent(id)}/name`, { method: 'PUT', body: { name } }),
  renameDevice: (nodeId, devId, name) =>
    request(`/api/nodes/${encodeURIComponent(nodeId)}/devices/${encodeURIComponent(devId)}/name`, {
      method: 'PUT',
      body: { name },
    }),
  usage: (period = 'day') => request(`/api/usage?period=${encodeURIComponent(period)}`),
  activity: (limit = 50) => request(`/api/activity?limit=${limit}`),
};
