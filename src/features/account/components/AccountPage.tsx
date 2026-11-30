import { Link } from 'react-router';
import { useEffect, useState } from 'react';
import { Globe, Heart, LogOut, Moon, Package, Sun } from 'lucide-react';

import { useApp } from '../../../context/AppContext';
import { useCustomerServices } from '../../../services/customer/useCustomerServices';
import { useAsyncResource } from '../../../hooks/useAsyncResource';
import type { MotorbikeModel } from '../../../types';
import { api, authApi } from '../../../services/apiClient';

export const AccountPage = () => {
  const { language, setLanguage, isDarkMode, setIsDarkMode, currentUser, logout, setActiveModal, acceptUser } =
    useApp();
  const en = language === 'en';
  useEffect(() => { if (!currentUser) setActiveModal('login'); }, [currentUser, setActiveModal]);
  const service = useCustomerServices();
  const [fullName, setFullName] = useState(currentUser?.name ?? '');
  const [phone, setPhone] = useState(currentUser?.phone ?? '');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  useEffect(() => { setFullName(currentUser?.name ?? ''); setPhone(currentUser?.phone ?? ''); }, [currentUser?.id, currentUser?.name, currentUser?.phone]);

  const favorites = useAsyncResource<string[]>(
    () => service.favorites.list(),
    [service]
  );
  const products = useAsyncResource<MotorbikeModel[]>(
    () => service.catalog.list(),
    [service]
  );

  const favoriteModels = (products.data ?? [])
    .filter((model) => favorites.data?.includes(model.id))
    .slice(0, 4);

  if (!currentUser) return <main className="mx-auto max-w-3xl px-4 py-10 text-slate-900 dark:text-slate-100"><section className="rounded-3xl bg-white p-6 text-center shadow-sm dark:bg-slate-900"><h1 className="text-2xl font-bold">{en ? 'Sign in to your account' : 'Đăng nhập tài khoản'}</h1><p className="mt-2 text-slate-500">{en ? 'Sign in or create an account to manage your RevHub profile.' : 'Đăng nhập hoặc tạo tài khoản để quản lý hồ sơ RevHub.'}</p><button type="button" onClick={() => setActiveModal('login')} className="mt-5 min-h-12 rounded-xl bg-blue-700 px-5 font-semibold text-white">{en ? 'Sign in or create account' : 'Đăng nhập hoặc tạo tài khoản'}</button></section></main>;

  return (
    <main className="mx-auto max-w-3xl px-4 py-6 pb-28 text-slate-900 dark:text-slate-100">
      {/* Account Profile Header */}
      <div className="rounded-3xl bg-gradient-to-br from-blue-900 to-blue-600 p-6 text-white shadow-sm">
        <p className="text-xs font-bold uppercase tracking-widest text-blue-200">
          {en ? 'Your RevHub account' : 'Tài khoản RevHub'}
        </p>
        <h1 className="mt-2 text-2xl font-bold">
          {currentUser?.name ?? (en ? 'Guest' : 'Khách')}
        </h1>
        <p className="mt-1 text-sm text-blue-100">
          {currentUser?.email ?? (en ? 'Demo session' : 'Phiên trải nghiệm')}
        </p>
      </div>

      <form className="mt-5 space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900" onSubmit={async (event) => { event.preventDefault(); setProfileBusy(true); setProfileMessage(''); try { await api('/customer/profile', { method: 'PATCH', body: JSON.stringify({ fullName, phone }) }); acceptUser(await authApi.current()); setProfileMessage(en ? 'Profile updated.' : 'Đã cập nhật hồ sơ.'); } catch (error) { setProfileMessage(error instanceof Error ? error.message : (en ? 'Could not update profile.' : 'Chưa thể cập nhật hồ sơ.')); } finally { setProfileBusy(false); } }}>
        <h2 className="font-bold">{en ? 'Profile details' : 'Thông tin hồ sơ'}</h2>
        <label className="block text-sm">{en ? 'Full name' : 'Họ và tên'}<input required maxLength={120} value={fullName} onChange={(event) => setFullName(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-800" /></label>
        <label className="block text-sm">{en ? 'Phone' : 'Số điện thoại'}<input required maxLength={32} value={phone} onChange={(event) => setPhone(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-800" /></label>
        <button disabled={profileBusy} className="rounded-xl bg-blue-700 px-4 py-2 font-semibold text-white disabled:opacity-60">{profileBusy ? (en ? 'Saving…' : 'Đang lưu…') : (en ? 'Save profile' : 'Lưu hồ sơ')}</button>
        {profileMessage && <p role="status" className="text-sm text-slate-600 dark:text-slate-300">{profileMessage}</p>}
      </form>

      <form className="mt-4 space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900" onSubmit={async (event) => { event.preventDefault(); if (newPassword !== confirmNewPassword) { setPasswordMessage(en ? 'New passwords do not match.' : 'Mật khẩu mới nhập lại không khớp.'); return; } setPasswordBusy(true); setPasswordMessage(''); try { await api('/auth/password/change', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) }); setPasswordMessage(en ? 'Password updated.' : 'Đã cập nhật mật khẩu.'); setCurrentPassword(''); setNewPassword(''); setConfirmNewPassword(''); } catch (error) { setPasswordMessage(error instanceof Error ? error.message : (en ? 'Could not update password.' : 'Chưa thể đổi mật khẩu.')); } finally { setPasswordBusy(false); } }}>
        <h2 className="font-bold">{en ? 'Change password' : 'Đổi mật khẩu'}</h2>
        <input required minLength={8} maxLength={128} type="password" autoComplete="current-password" aria-label={en ? 'Current password' : 'Mật khẩu hiện tại'} placeholder={en ? 'Current password' : 'Mật khẩu hiện tại'} value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="w-full rounded-xl border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-800" />
        <input required minLength={8} maxLength={128} type="password" autoComplete="new-password" aria-label={en ? 'New password' : 'Mật khẩu mới'} placeholder={en ? 'New password' : 'Mật khẩu mới'} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full rounded-xl border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-800" />
        <input required minLength={8} maxLength={128} type="password" autoComplete="new-password" aria-label={en ? 'Confirm new password' : 'Nhập lại mật khẩu mới'} placeholder={en ? 'Confirm new password' : 'Nhập lại mật khẩu mới'} value={confirmNewPassword} onChange={(e) => setConfirmNewPassword(e.target.value)} className="w-full rounded-xl border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-800" />
        <button disabled={passwordBusy} className="rounded-xl bg-blue-700 px-4 py-2 font-semibold text-white disabled:opacity-60">{passwordBusy ? (en ? 'Updating…' : 'Đang cập nhật…') : (en ? 'Update password' : 'Cập nhật mật khẩu')}</button>
        {passwordMessage && <p role="status" className="text-sm">{passwordMessage}</p>}
      </form>

      {/* Account Settings & Actions */}
      <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <Link
          to="/orders"
          className="flex min-h-14 items-center gap-3 border-b border-slate-100 px-4 text-sm font-semibold transition hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
        >
          <Package className="size-5 text-blue-700 dark:text-blue-400" />
          <span>{en ? 'Orders' : 'Đơn hàng'}</span>
          <span className="ml-auto text-slate-400">›</span>
        </Link>

        <Link
          to="/catalog"
          className="flex min-h-14 items-center gap-3 border-b border-slate-100 px-4 text-sm font-semibold transition hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
        >
          <Heart className="size-5 text-blue-700 dark:text-blue-400" />
          <span>
            {en
              ? `Saved bikes (${favorites.data?.length ?? 0})`
              : `Xe yêu thích (${favorites.data?.length ?? 0})`}
          </span>
          <span className="ml-auto text-slate-400">›</span>
        </Link>

        {/* Language Toggle */}
        <div className="flex min-h-14 items-center gap-3 border-b border-slate-100 px-4 dark:border-slate-800">
          <Globe className="size-5 text-blue-700 dark:text-blue-400" />
          <span className="flex-1 text-sm font-semibold">
            {en ? 'Language' : 'Ngôn ngữ'}
          </span>
          <button
            type="button"
            onClick={() => setLanguage(en ? 'vi' : 'en')}
            className="rounded-full bg-blue-50 px-3 py-2 text-xs font-bold text-blue-800 transition hover:bg-blue-100 dark:bg-blue-950 dark:text-blue-300 dark:hover:bg-blue-900"
          >
            {en ? 'English' : 'Tiếng Việt'}
          </button>
        </div>

        {/* Theme Appearance Toggle */}
        <button
          type="button"
          onClick={() => setIsDarkMode(!isDarkMode)}
          className="flex min-h-14 w-full items-center gap-3 border-b border-slate-100 px-4 text-sm font-semibold transition hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
        >
          {isDarkMode ? (
            <Moon className="size-5 text-blue-400" />
          ) : (
            <Sun className="size-5 text-blue-700" />
          )}
          <span>{en ? 'Dark appearance' : 'Giao diện tối'}</span>
          <span className="ml-auto text-slate-400">{isDarkMode ? 'On' : 'Off'}</span>
        </button>

        <button
          type="button"
          onClick={logout}
          className="flex min-h-14 w-full items-center gap-3 px-4 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
        >
          <LogOut className="size-5" />
          <span>{en ? 'Sign out' : 'Đăng xuất'}</span>
        </button>
      </section>

      {/* Saved Vehicles Section */}
      <section className="mt-5">
        <h2 className="font-bold text-slate-900 dark:text-slate-100">
          {en ? 'Saved vehicles' : 'Xe yêu thích'}
        </h2>

        <div className="mt-3 grid grid-cols-2 gap-3">
          {favoriteModels.map((model) => (
            <Link
              key={model.id}
              to={`/products/${model.id}`}
              className="rounded-xl border border-slate-200 bg-white p-3 text-sm font-semibold shadow-sm transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800/60"
            >
              {en ? model.nameEn ?? model.name : model.name}
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
};
