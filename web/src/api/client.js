const TOKEN_KEY = 'iot_api_token';

export function getToken() {
  return sessionStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(t) {
  const v = (t || '').trim();
  if (v) sessionStorage.setItem(TOKEN_KEY, v);
  else sessionStorage.removeItem(TOKEN_KEY);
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
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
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
  nodes: () => request('/api/nodes'),
  node: (id) => request(`/api/nodes/${encodeURIComponent(id)}`),
  cmd: (id, body) => request(`/api/nodes/${encodeURIComponent(id)}/cmd`, { method: 'POST', body }),
  config: (id, body) => request(`/api/nodes/${encodeURIComponent(id)}/config`, { method: 'PUT', body }),
  usage: (period = 'day') => request(`/api/usage?period=${encodeURIComponent(period)}`),
  activity: (limit = 50) => request(`/api/activity?limit=${limit}`),
};
