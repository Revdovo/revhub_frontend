import { ApiError, api, authApi, readSession, saveSession, streamApiEvents } from '../../../src/services/apiClient';

describe('apiClient service', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    localStorage.clear();
    jest.restoreAllMocks();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  describe('session storage helpers', () => {
    it('saves and reads valid session', () => {
      const session = { access_token: 'tok-1', refresh_token: 'ref-1' };
      saveSession(session);
      expect(readSession()).toEqual(session);
    });

    it('clears session when saveSession(null) is called', () => {
      saveSession({ access_token: 'tok-1', refresh_token: 'ref-1' });
      saveSession(null);
      expect(readSession()).toBeNull();
    });

    it('returns null when localStorage contains corrupted JSON', () => {
      localStorage.setItem('revhub.auth.session', '{broken');
      expect(readSession()).toBeNull();
    });
  });

  describe('api()', () => {
    it('attaches Authorization header when session exists and parses JSON', async () => {
      saveSession({ access_token: 'jwt-123', refresh_token: 'ref-123' });
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ ok: true }),
      } as Response);

      const res = await api<{ ok: boolean }>('/catalog/models');
      expect(res).toEqual({ ok: true });
      const [, init] = (global.fetch as jest.Mock).mock.calls[0];
      expect((init.headers as Headers).get('Authorization')).toBe('Bearer jwt-123');
      expect((init.headers as Headers).get('Content-Type')).toBe('application/json');
    });

    it('omits Content-Type for FormData body', async () => {
      const form = new FormData();
      form.append('file', 'data');
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ uploaded: true }),
      } as Response);

      await api('/uploads', { method: 'POST', body: form });
      const [, init] = (global.fetch as jest.Mock).mock.calls[0];
      expect((init.headers as Headers).has('Content-Type')).toBe(false);
    });

    it('returns null for 204 No Content responses', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 204,
        json: async () => null,
      } as Response);

      const res = await api('/notifications/1/read', { method: 'PATCH' });
      expect(res).toBeNull();
    });

    it('refreshes token on 401 and retries request once', async () => {
      saveSession({ access_token: 'old-tok', refresh_token: 'ref-1' });
      global.fetch = jest
        .fn()
        .mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({ message: 'Expired' }) } as Response)
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({ session: { access_token: 'new-tok', refresh_token: 'ref-2' } }),
        } as Response)
        .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ id: 'u1' }) } as Response);

      const res = await api<{ id: string }>('/auth/me');
      expect(res).toEqual({ id: 'u1' });
      expect(readSession()?.access_token).toBe('new-tok');
      expect(global.fetch).toHaveBeenCalledTimes(3);
    });

    it('clears session and throws ApiError when refresh fails on 401', async () => {
      saveSession({ access_token: 'old-tok', refresh_token: 'ref-bad' });
      global.fetch = jest
        .fn()
        .mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({ message: 'Unauthorized' }) } as Response)
        .mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({ message: 'Invalid refresh' }) } as Response);

      await expect(api('/auth/me')).rejects.toThrow(ApiError);
      expect(readSession()).toBeNull();
    });

    it('maps array messages and fieldErrors into ApiError', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({
          message: ['Invalid email', 'Weak password'],
          fieldErrors: { email: ['Required'], password: 'Too short' },
        }),
      } as Response);

      try {
        await api('/auth/signup', { method: 'POST' });
        fail('Expected ApiError');
      } catch (err) {
        expect(err).toBeInstanceOf(ApiError);
        expect((err as ApiError).status).toBe(400);
        expect((err as ApiError).message).toBe('Invalid email, Weak password');
        expect((err as ApiError).fields).toEqual({ email: 'Required', password: 'Too short' });
      }
    });
  });

  describe('authApi', () => {
    it('saves session on signUp when session is returned', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => ({
          user: { id: 'u1', email: 'a@b.com', role: 'CUSTOMER', full_name: 'An', phone: '0901' },
          session: { access_token: 'tok-up', refresh_token: 'ref-up' },
          needsEmailConfirmation: false,
        }),
      } as Response);

      await authApi.signUp({ fullName: 'An', phone: '0901', email: 'a@b.com', password: 'Password1!' });
      expect(readSession()?.access_token).toBe('tok-up');
    });

    it('throws ApiError on invalid password reset completion', async () => {
      global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 400 } as Response);
      await expect(authApi.completePasswordReset('bad', 'NewPass1!')).rejects.toThrow(ApiError);
    });

    it('requests password reset, signs in, fetches current user, and signs out clearing session', async () => {
      global.fetch = jest
        .fn()
        .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ accepted: true }) } as Response)
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            user: { id: 'u2', email: 'b@c.com', role: 'CUSTOMER', full_name: 'Bình', phone: '0902' },
            session: { access_token: 'tok-in', refresh_token: 'ref-in' },
          }),
        } as Response)
        .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ id: 'u2' }) } as Response)
        .mockResolvedValueOnce({ ok: true, status: 204, json: async () => null } as Response);

      expect(await authApi.requestPasswordReset('b@c.com')).toEqual({ accepted: true });
      await authApi.signIn({ email: 'b@c.com', password: 'Password1!' });
      expect(readSession()?.access_token).toBe('tok-in');
      expect(await authApi.current()).toEqual({ id: 'u2' });
      await authApi.signOut();
      expect(readSession()).toBeNull();
    });
  });

  describe('streamApiEvents', () => {
    it('parses SSE data events from ReadableStream and calls onOpen', async () => {
      const chunks = [
        new TextEncoder().encode('data: {"type":"ready"}\n\n'),
        new TextEncoder().encode('data: {"type":"update","count":2}\n\n'),
      ];
      let idx = 0;
      const reader = {
        read: jest.fn().mockImplementation(async () =>
          idx < chunks.length ? { done: false, value: chunks[idx++] } : { done: true, value: undefined },
        ),
        releaseLock: jest.fn(),
      };
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        body: { getReader: () => reader },
      } as unknown as Response);

      const events: Record<string, unknown>[] = [];
      const onOpen = jest.fn();
      await streamApiEvents('/events', new AbortController().signal, (ev) => events.push(ev), onOpen);
      expect(onOpen).toHaveBeenCalledTimes(1);
      expect(events).toEqual([{ type: 'ready' }, { type: 'update', count: 2 }]);
    });

    it('throws ApiError when SSE stream response is not ok', async () => {
      global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 503, body: null } as Response);
      await expect(streamApiEvents('/events', new AbortController().signal, jest.fn())).rejects.toThrow(ApiError);
    });
  });
});
