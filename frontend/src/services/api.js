const API_BASE_URL_KEY = 'nexora.api.base-url';
const ENV_API_BASE_URL = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL;
const AUTH_SESSION_KEY = 'nexora.auth.session';

function defaultApiBaseUrl() {
  if (ENV_API_BASE_URL) {
    try { return normalizeApiBaseUrl(ENV_API_BASE_URL); } catch { /* Fall back to the conventional local API host. */ }
  }
  return `${window.location.protocol}//${window.location.hostname}:8000`;
}

export function getApiBaseUrl() {
  try {
    const stored = window.localStorage.getItem(API_BASE_URL_KEY);
    return stored ? normalizeApiBaseUrl(stored) : defaultApiBaseUrl();
  } catch {
    return defaultApiBaseUrl();
  }
}

export function normalizeApiBaseUrl(value) {
  const input = String(value || '').trim();
  const withProtocol = /^[a-z][a-z\d+.-]*:\/\//i.test(input) ? input : `http://${input}`;
  const parsed = new URL(withProtocol);
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Use an HTTP or HTTPS service URL.');
  return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
}

export function saveApiBaseUrl(value) {
  const normalized = normalizeApiBaseUrl(value);
  window.localStorage.setItem(API_BASE_URL_KEY, normalized);
  return normalized;
}

// Kept for consumers that only need the startup value; requests use getApiBaseUrl()
// so a developer-edited URL takes effect immediately and after reload.
const API_BASE_URL = getApiBaseUrl();

export function getAuthSession() {
  try {
    const value = window.localStorage.getItem(AUTH_SESSION_KEY);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

export function saveAuthSession(payload) {
  const token = payload?.access_token || payload?.token || payload?.data?.access_token || payload?.data?.token;
  if (!token) return null;
  const session = { token, user: payload?.user || payload?.data?.user || null };
  window.localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
  return session;
}

export function clearAuthSession() {
  window.localStorage.removeItem(AUTH_SESSION_KEY);
}

export const registerUser = ({ name, email, password }) => request('/auth/register', {
  method: 'POST',
  body: JSON.stringify({ name, email, password }),
});

export const loginUser = ({ email, password }) => request('/auth/login', {
  method: 'POST',
  body: JSON.stringify({ email, password }),
});

async function request(path, options, baseUrl = getApiBaseUrl()) {
  const token = getAuthSession()?.token;
  const response = await fetch(new URL(path.replace(/^\/+/, ''), `${baseUrl.replace(/\/+$/, '')}/`), {
    ...options,
    headers: {
      ...(options?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.detail || data?.message || `${response.status} ${response.statusText}`);
  return data;
}

export async function checkHealth(baseUrl = getApiBaseUrl()) {
  try {
    const data = await request('/health', undefined, baseUrl);
    return { status: 'ok', mode: 'live', statusCode: 200, data };
  } catch (error) {
    const message = error.message === 'Failed to fetch'
      ? 'Backend is offline. Check the server and API URL.'
      : error.message;
    return { status: 'error', mode: 'offline', message };
  }
}

export const getWorkspaceData = () => request('/dashboard');
export const performRemediationAction = (incidentId, action) => request(
  `/incidents/${encodeURIComponent(incidentId)}/remediation/${action}`,
  { method: 'POST' },
);
export const getDocuments = () => request('/documents');
export const deleteDocument = (id) => request(`/documents/${encodeURIComponent(id)}`, { method: 'DELETE' });

export function uploadDocument(file, onProgress) {
  return new Promise((resolve, reject) => {
    const body = new FormData();
    body.append('file', file);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', new URL('upload', `${getApiBaseUrl().replace(/\/+$/, '')}/`));
    const token = getAuthSession()?.token;
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      let data;
      try { data = JSON.parse(xhr.responseText); } catch { data = null; }
      if (xhr.status >= 200 && xhr.status < 300) resolve(data);
      else reject(new Error(data?.detail || data?.message || `${xhr.status} ${xhr.statusText}`));
    };
    xhr.onerror = () => reject(new Error('Upload failed. Check the backend connection.'));
    xhr.send(body);
  });
}

export const sendChatMessage = ({ message, conversationId, documentIds }) => request('/chat', {
  method: 'POST',
  body: JSON.stringify({ message, conversation_id: conversationId, document_ids: documentIds }),
});

export { API_BASE_URL };
