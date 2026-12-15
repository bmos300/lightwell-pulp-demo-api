/**
 * Thin client for https://console.redhat.com/api/lightwell/v0.1
 * (OpenAPI: https://console.redhat.com/api/lightwell/v0.1/openapi.json)
 */

const LIGHTWELL_API =
  process.env.LIGHTWELL_API || 'https://console.redhat.com/api/lightwell/v0.1';
const SSO_TOKEN_URL =
  'https://sso.redhat.com/auth/realms/redhat-external/protocol/openid-connect/token';

let cached = { token: null, expiresAt: 0 };

function loadOfflineToken() {
  const t = (process.env.OFFLINE_TOKEN || process.env.LIGHTWELL_OFFLINE_TOKEN || '').trim();
  return t && t !== '...' ? t : '';
}

async function getAccessToken() {
  const offline = loadOfflineToken();
  if (!offline) return null;

  const now = Date.now();
  if (cached.token && now < cached.expiresAt - 30_000) return cached.token;

  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    client_id: 'rhsm-api',
    refresh_token: offline,
  });
  const resp = await fetch(SSO_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const data = await resp.json();
  if (!data.access_token) {
    const err = new Error(data.error_description || data.error || 'SSO token exchange failed');
    err.status = 401;
    err.detail = data;
    throw err;
  }
  cached = {
    token: data.access_token,
    expiresAt: now + (Number(data.expires_in) || 900) * 1000,
  };
  return cached.token;
}

/**
 * GET a Lightwell catalog path. Defaults demo=true for public-demo alignment.
 */
export async function lightwellGet(pathname, query = {}) {
  const url = new URL(`${LIGHTWELL_API}${pathname.startsWith('/') ? pathname : `/${pathname}`}`);
  const q = { demo: 'true', ...query };
  for (const [k, v] of Object.entries(q)) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
  }

  const headers = { Accept: 'application/json' };
  const token = await getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const resp = await fetch(url, { headers });
  const text = await resp.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text.slice(0, 2000) };
  }
  if (!resp.ok) {
    const err = new Error(
      json?.errors?.[0]?.detail || json?.message || `Lightwell HTTP ${resp.status}`,
    );
    err.status = resp.status;
    err.detail = json;
    throw err;
  }
  return json;
}

export { LIGHTWELL_API, loadOfflineToken };
