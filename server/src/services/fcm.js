import { createSign } from 'node:crypto';
import { readFile } from 'node:fs/promises';

let cache = { token: '', exp: 0 };
let warned = false;

function b64url(input) {
  return Buffer.from(input).toString('base64url');
}

async function serviceAccount() {
  const file = process.env.FCM_SERVICE_ACCOUNT_FILE;
  if (file) {
    const raw = await readFile(file, 'utf8');
    return JSON.parse(raw);
  }
  const inline = process.env.FCM_SERVICE_ACCOUNT_JSON;
  if (inline) return JSON.parse(inline);
  const projectId = process.env.FCM_PROJECT_ID;
  const clientEmail = process.env.FCM_CLIENT_EMAIL;
  let privateKey = process.env.FCM_PRIVATE_KEY || '';
  if (projectId && clientEmail && privateKey) {
    privateKey = privateKey.replace(/\\n/g, '\n');
    return { project_id: projectId, client_email: clientEmail, private_key: privateKey };
  }
  return null;
}

async function accessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  if (cache.token && cache.exp - 60 > now) return cache.token;
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  }));
  const sign = createSign('RSA-SHA256');
  sign.update(`${header}.${claim}`);
  const jwt = `${header}.${claim}.${sign.sign(sa.private_key, 'base64url')}`;
  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion: jwt,
  });
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || `fcm oauth ${res.status}`);
  }
  cache = { token: data.access_token, exp: now + Number(data.expires_in || 3600) };
  return cache.token;
}

export async function fcmSend({ token, title, body, data }) {
  const sa = await serviceAccount();
  if (!sa?.project_id || !sa.client_email || !sa.private_key) {
    if (!warned) {
      warned = true;
      console.warn('[fcm] kredensial belum diisi — push dilewati');
    }
    return false;
  }
  const bearer = await accessToken(sa);
  const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${bearer}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: {
        token,
        notification: { title, body },
        data: Object.fromEntries(Object.entries(data || {}).map(([k, v]) => [k, String(v ?? '')])),
        android: {
          priority: 'HIGH',
          notification: { channel_id: 'dewa_alerts', sound: 'default' },
        },
      },
    }),
  });
  const errText = await res.text().catch(() => '');
  if (!res.ok) {
    let code = '';
    try {
      const errBody = JSON.parse(errText);
      code = errBody.error?.details?.find((d) => d.errorCode)?.errorCode || errBody.error?.status || '';
    } catch { /* bukan json */ }
    if (code === 'UNREGISTERED' || code === 'INVALID_ARGUMENT') return 'drop';
    throw new Error(`fcm ${res.status} ${errText.slice(0, 180)}`);
  }
  return true;
}
