export interface ApiSession { access_token: string; refresh_token: string; expires_at?: number; token_type?: string }
export interface ApiUser { id: string; email: string; role: 'CUSTOMER' | 'SELLER' | 'ADMIN'; full_name: string; phone: string; department?: string | null }
export interface ApiEnvelope<T> { data: T; page?: number; pageSize?: number; total?: number }

const SESSION_KEY = 'revhub.auth.session';
const API_URL = ((import.meta as ImportMeta & { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL || 'http://localhost:3001/api').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly fields: Record<string, string> = {}) { super(message); }
}

export const readSession = (): ApiSession | null => {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null') as ApiSession | null; } catch { return null; }
};
export const saveSession = (session: ApiSession | null) => {
  if (session) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } else {
    localStorage.removeItem(SESSION_KEY);
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('revhub:session-expired'));
  }
};

async function refreshSession(): Promise<string | null> {
  const current = readSession();
  if (!current?.refresh_token) return null;
  const response = await fetch(`${API_URL}/auth/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: current.refresh_token }) });
  if (!response.ok) { saveSession(null); return null; }
  const payload = await response.json() as { session: ApiSession | null };
  if (!payload.session) { saveSession(null); return null; }
  saveSession(payload.session);
  return payload.session.access_token;
}

export async function api<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const headers = new Headers(init.headers);
  if (typeof FormData !== 'undefined' && init.body instanceof FormData) headers.delete('Content-Type');
  else headers.set('Content-Type', 'application/json');
  const session = readSession();
  if (session?.access_token) headers.set('Authorization', `Bearer ${session.access_token}`);
  let response = await fetch(`${API_URL}${path}`, { ...init, headers });
  if (response.status === 401 && retry && session?.refresh_token) {
    const token = await refreshSession();
    if (token) { headers.set('Authorization', `Bearer ${token}`); response = await fetch(`${API_URL}${path}`, { ...init, headers }); }
  }
  const body = response.status === 204 ? null : await response.json().catch(() => null) as { message?: string | string[]; errors?: Record<string, string>; fieldErrors?: Record<string, string | string[]> } | null;
  if (!response.ok) {
    const message = Array.isArray(body?.message) ? body.message.join(', ') : body?.message || `Request failed (${response.status})`;
    if (response.status === 401) saveSession(null);
    const fields = body?.errors ?? Object.fromEntries(Object.entries(body?.fieldErrors ?? {}).map(([key, value]) => [key, Array.isArray(value) ? value.join(', ') : value]));
    throw new ApiError(message, response.status, fields);
  }
  return body as T;
}

export async function streamApiEvents(
  path: string,
  signal: AbortSignal,
  onEvent: (event: Record<string, unknown>) => void,
  onOpen?: () => void,
): Promise<void> {
  const headers = new Headers({ Accept: 'text/event-stream' });
  let session = readSession();
  if (session?.access_token) headers.set('Authorization', `Bearer ${session.access_token}`);
  let response = await fetch(`${API_URL}${path}`, { headers, signal, cache: 'no-store' });
  if (response.status === 401 && session?.refresh_token) {
    const token = await refreshSession();
    session = readSession();
    if (token) { headers.set('Authorization', `Bearer ${token}`); response = await fetch(`${API_URL}${path}`, { headers, signal, cache: 'no-store' }); }
  }
  if (!response.ok || !response.body) throw new ApiError(`Event stream failed (${response.status})`, response.status);
  onOpen?.();
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let dataLines: string[] = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (!line) {
          if (dataLines.length) {
            try { const parsed = JSON.parse(dataLines.join('\n')) as Record<string, unknown>; onEvent(parsed); } catch { /* Ignore malformed event frames. */ }
            dataLines = [];
          }
        } else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart());
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export const authApi = {
  async requestPasswordReset(email: string) { return api<{ accepted: boolean }>('/auth/password-reset', { method: 'POST', body: JSON.stringify({ email }) }, false); },
  async completePasswordReset(accessToken: string, newPassword: string) {
    const response = await fetch(`${API_URL}/auth/password-reset/complete`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ newPassword }) });
    if (!response.ok) throw new ApiError('Password reset link is invalid or expired.', response.status);
    return response.json() as Promise<{ updated: boolean }>;
  },
  async signUp(input: { fullName: string; phone: string; email: string; password: string }) {
    const result = await api<{ user: ApiUser | null; session: ApiSession | null; needsEmailConfirmation: boolean }>('/auth/signup', { method: 'POST', body: JSON.stringify(input) }, false);
    if (result.session) saveSession(result.session);
    return result;
  },
  async signIn(input: { email: string; password: string }) {
    const result = await api<{ user: ApiUser; session: ApiSession }>('/auth/signin', { method: 'POST', body: JSON.stringify(input) }, false);
    saveSession(result.session);
    return result;
  },
  async current() { return api<ApiUser>('/auth/me'); },
  async signOut() {
    try { await api('/auth/signout', { method: 'POST' }, false); } finally { saveSession(null); }
  },
};
