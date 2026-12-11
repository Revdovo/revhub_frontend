import { api, ApiError, authApi, readSession, saveSession } from '../../../src/services/apiClient';

describe('API Client & Auth Session Helpers (apiClient.ts)', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    localStorage.clear();
    global.fetch = jest.fn();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it('persists, reads, and clears auth session in localStorage', () => {
    // Arrange
    const session = { access_token: 'acc-1', refresh_token: 'ref-1' };

    // Act & Assert
    saveSession(session);
    expect(readSession()).toEqual(session);

    saveSession(null);
    expect(readSession()).toBeNull();

    localStorage.setItem('revhub.auth.session', '{broken-json');
    expect(readSession()).toBeNull();
  });

  it('attaches Bearer token and retries once after refreshing on 401', async () => {
    // Arrange
    saveSession({ access_token: 'expired-tok', refresh_token: 'ref-1' });
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({ message: 'Unauthorized' }) })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ session: { access_token: 'fresh-tok', refresh_token: 'ref-2' } }),
      })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ ok: true }) });

    // Act
    const result = await api<{ ok: boolean }>('/auth/me');

    // Assert
    expect(result).toEqual({ ok: true });
    expect(readSession()?.access_token).toBe('fresh-tok');
    expect(global.fetch).toHaveBeenCalledTimes(3);
  });

  it('throws ApiError with normalized fieldErrors and clears session on unrecoverable 401', async () => {
    // Arrange
    saveSession({ access_token: 'bad-tok', refresh_token: '' });
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      status: 400,
      json: async () => ({ message: ['Invalid email'], fieldErrors: { email: ['must be email'] } }),
    });

    // Act & Assert: 400 with fieldErrors
    await expect(api('/auth/signin', { method: 'POST' }, false)).rejects.toMatchObject({
      status: 400,
      message: 'Invalid email',
      fields: { email: 'must be email' },
    });

    // 401 clears session
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({ message: 'Expired' }),
    });
    await expect(api('/auth/me', {}, false)).rejects.toBeInstanceOf(ApiError);
    expect(readSession()).toBeNull();
  });

  it('handles authApi signIn, signUp, requestPasswordReset, completePasswordReset, and signOut', async () => {
    // Arrange
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ user: { id: 'u-1', role: 'CUSTOMER' }, session: { access_token: 't1', refresh_token: 'r1' } }),
      })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ accepted: true }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ updated: true }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ signedOut: true }) });

    // Act
    const signedIn = await authApi.signIn({ email: 'a@b.com', password: 'Password123!' });
    const resetReq = await authApi.requestPasswordReset('a@b.com');
    const resetDone = await authApi.completePasswordReset('rec-tok', 'NewPassword123!');
    await authApi.signOut();

    // Assert
    expect(signedIn.user.id).toBe('u-1');
    expect(resetReq.accepted).toBe(true);
    expect(resetDone.updated).toBe(true);
    expect(readSession()).toBeNull();
  });

  it('handles signUp, current(), 204 No Content, and FormData uploads', async () => {
    // Arrange
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({ user: { id: 'u-2', role: 'CUSTOMER' }, session: { access_token: 't2', refresh_token: 'r2' }, needsEmailConfirmation: false }),
      })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ id: 'u-2', email: 'b@c.com' }) })
      .mockResolvedValueOnce({ ok: true, status: 204, json: async () => null });

    // Act
    const signUpRes = await authApi.signUp({ fullName: 'B', phone: '0901234567', email: 'b@c.com', password: 'Password123!' });
    const me = await authApi.current();
    const formData = new FormData();
    formData.append('file', 'data');
    const empty = await api('/upload', { method: 'POST', body: formData });

    // Assert
    expect(signUpRes.user?.id).toBe('u-2');
    expect(me.id).toBe('u-2');
    expect(empty).toBeNull();
  });
});
