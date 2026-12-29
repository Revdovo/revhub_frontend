import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { authApi, saveSession } from '../../../services/apiClient';

function parseRecoveryToken(): string {
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.hash.slice(1));
  const accessToken = params.get('access_token') ?? '';
  return params.get('type') === 'recovery' && accessToken ? accessToken : '';
}

export function PasswordResetPage() {
  const [token, setToken] = useState<string>(() => parseRecoveryToken());
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState(() =>
    parseRecoveryToken() ? '' : 'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.'
  );
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (window.location.hash) {
      window.history.replaceState({}, document.title, `${window.location.pathname}${window.location.search}`);
    }
  }, []);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password.length < 8 || password.length > 128) { setMessage('Mật khẩu cần từ 8 đến 128 ký tự.'); return; }
    if (password !== confirm) { setMessage('Mật khẩu nhập lại không khớp.'); return; }
    setBusy(true); setMessage('');
    try { await authApi.completePasswordReset(token, password); saveSession(null); setToken(''); setMessage('Đã cập nhật mật khẩu. Bạn có thể đăng nhập lại.'); }
    catch { setMessage('Liên kết không hợp lệ hoặc đã hết hạn. Hãy yêu cầu liên kết mới.'); }
    finally { setBusy(false); setPassword(''); setConfirm(''); }
  };
  return <main className="mx-auto max-w-md px-4 py-16"><section className="rounded-2xl bg-white p-6 shadow dark:bg-slate-900"><h1 className="text-xl font-bold">Đặt lại mật khẩu</h1>{token && <form onSubmit={submit} className="mt-5 space-y-3"><input required type="password" minLength={8} maxLength={128} autoComplete="new-password" aria-label="Mật khẩu mới" placeholder="Mật khẩu mới" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border p-3 dark:bg-slate-800"/><input required type="password" minLength={8} maxLength={128} autoComplete="new-password" aria-label="Nhập lại mật khẩu" placeholder="Nhập lại mật khẩu" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="w-full rounded-xl border p-3 dark:bg-slate-800"/><button disabled={busy} className="w-full rounded-xl bg-blue-700 p-3 font-semibold text-white disabled:opacity-60">{busy ? 'Đang cập nhật…' : 'Cập nhật mật khẩu'}</button></form>}{message && <p role="status" className="mt-4 text-sm">{message}</p>}<Link to="/" className="mt-5 inline-block text-sm text-blue-700">Về trang chủ</Link></section></main>;
}
