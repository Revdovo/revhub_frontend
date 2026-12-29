import { Link } from 'react-router';
import { useEffect, useRef, useState } from 'react';
import { ChevronRight, Globe, Heart, KeyRound, LogOut, Moon, Package, ShieldCheck, Sun, UserRound } from 'lucide-react';

import { useApp } from '../../../context/AppContext';
import { useCustomerServices } from '../../../services/customer/useCustomerServices';
import { useAsyncResource } from '../../../hooks/useAsyncResource';
import type { MotorbikeModel, UserRole } from '../../../types';
import { api, authApi } from '../../../services/apiClient';
import { formatVnd } from '../../../utils/formatters';
import { ImageWithFallback } from '../../../components/ui/ImageWithFallback';

const getInitials = (name?: string) => {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'R';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const ROLE_LABELS: Record<UserRole, { vi: string; en: string }> = {
  CUST: { vi: 'Khách hàng', en: 'Customer' },
  SALE: { vi: 'Nhân viên bán hàng', en: 'Seller' },
  ADMIN: { vi: 'Quản trị viên', en: 'Administrator' },
  GUEST: { vi: 'Khách', en: 'Guest' },
};

export const AccountPage = () => {
  const { language, setLanguage, isDarkMode, setIsDarkMode, currentUser, authReady, logout, setActiveModal, acceptUser } =
    useApp();
  const en = language === 'en';
  const signedOutRef = useRef(false);
  useEffect(() => {
    if (!authReady) return;
    if (currentUser) {
      signedOutRef.current = false;
      setActiveModal((prev) => (prev === 'login' ? null : prev));
      return;
    }
    if (!signedOutRef.current) setActiveModal('login');
  }, [authReady, currentUser, setActiveModal]);
  const service = useCustomerServices();
  const isCustomer = currentUser?.role === 'CUST';
  const [fullName, setFullName] = useState(currentUser?.name ?? '');
  const [phone, setPhone] = useState(currentUser?.phone ?? '');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');
  const [profileError, setProfileError] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);

  useEffect(() => {
    setFullName(currentUser?.name ?? '');
    setPhone(currentUser?.phone ?? '');
  }, [currentUser?.id, currentUser?.name, currentUser?.phone]);

  const favorites = useAsyncResource<string[]>(
    () => (isCustomer && currentUser?.id ? service.favorites.list() : Promise.resolve([])),
    [service, isCustomer, currentUser?.id]
  );
  const products = useAsyncResource<MotorbikeModel[]>(
    () => (isCustomer ? service.catalog.list() : Promise.resolve([])),
    [service, isCustomer]
  );

  const favoriteModels = (products.data ?? [])
    .filter((model) => favorites.data?.includes(model.id))
    .slice(0, 4);

  if (!currentUser) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-slate-900 dark:text-slate-100">
        <section className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand-50 text-brand-700 dark:bg-brand-950/70 dark:text-brand-300">
            <UserRound className="size-7" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-bold">
            {en ? 'Sign in to your account' : 'Đăng nhập tài khoản'}
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            {en
              ? 'Sign in or create an account to manage your RevHub profile, orders and saved vehicles.'
              : 'Đăng nhập hoặc tạo tài khoản để quản lý hồ sơ RevHub, đơn hàng và xe yêu thích.'}
          </p>
          <button
            type="button"
            onClick={() => setActiveModal('login')}
            className="mt-6 min-h-12 rounded-xl bg-brand-700 px-6 text-sm font-semibold text-white transition hover:bg-brand-800"
          >
            {en ? 'Sign in or create account' : 'Đăng nhập hoặc tạo tài khoản'}
          </button>
        </section>
      </div>
    );
  }

  const savedCount = favorites.data?.length ?? 0;
  const roleLabel = ROLE_LABELS[currentUser.role]?.[en ? 'en' : 'vi'] ?? currentUser.role;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-28 text-slate-900 dark:text-slate-100 sm:px-6 lg:px-8">
      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Left Column: Profile Identity Card & Preferences */}
        <aside className="space-y-4 lg:sticky lg:top-6 lg:col-span-4">
          <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-brand-950 via-brand-800 to-brand-700 p-6 text-white shadow-md">
            <div className="flex items-center gap-4">
              <div className="grid size-14 shrink-0 place-items-center rounded-2xl border border-white/20 bg-white/15 text-lg font-black tracking-wide text-white shadow-inner">
                {getInitials(currentUser.name)}
              </div>
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-brand-100">
                  <ShieldCheck className="size-3" aria-hidden="true" />
                  {roleLabel}
                </span>
                <h1 className="mt-1 truncate text-xl font-bold leading-tight">
                  {currentUser.name || (en ? 'Guest' : 'Khách')}
                </h1>
                <p className="truncate text-xs text-brand-100/90">
                  {currentUser.email}
                </p>
              </div>
            </div>

            {isCustomer ? (
              <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-white/15 pt-4">
                <Link
                  to="/orders"
                  className="rounded-2xl bg-white/10 p-3 transition hover:bg-white/15"
                >
                  <span className="block text-[11px] font-medium text-brand-100/80">
                    {en ? 'Reservations' : 'Đơn hàng'}
                  </span>
                  <span className="mt-0.5 inline-flex items-center gap-1 text-sm font-bold text-white">
                    {en ? 'View orders' : 'Xem đơn'}
                    <ChevronRight className="size-3.5" aria-hidden="true" />
                  </span>
                </Link>
                <Link
                  to="/catalog"
                  className="rounded-2xl bg-white/10 p-3 transition hover:bg-white/15"
                >
                  <span className="block text-[11px] font-medium text-brand-100/80">
                    {en ? 'Saved bikes' : 'Xe yêu thích'}
                  </span>
                  <span className="mt-0.5 block text-lg font-extrabold leading-tight text-white">
                    {savedCount}
                  </span>
                </Link>
              </div>
            ) : (
              <div className="mt-5 border-t border-white/15 pt-4">
                <Link
                  to="/staff"
                  className="inline-flex w-full items-center justify-between rounded-2xl bg-white/10 p-3 text-sm font-bold text-white transition hover:bg-white/15"
                >
                  <span>{en ? 'Open staff portal' : 'Vào cổng vận hành'}</span>
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
            )}
          </section>

          {/* Preferences & Shortcuts */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
            {isCustomer && (
              <>
                <Link
                  to="/orders"
                  className="flex min-h-14 items-center gap-3 border-b border-slate-100 px-4 text-sm font-semibold transition hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
                >
                  <Package className="size-5 text-brand-700 dark:text-brand-300" aria-hidden="true" />
                  <span>{en ? 'Orders' : 'Đơn hàng'}</span>
                  <ChevronRight className="ml-auto size-4 text-slate-400" aria-hidden="true" />
                </Link>

                <Link
                  to="/catalog"
                  className="flex min-h-14 items-center gap-3 border-b border-slate-100 px-4 text-sm font-semibold transition hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
                >
                  <Heart className="size-5 text-brand-700 dark:text-brand-300" aria-hidden="true" />
                  <span>
                    {en ? `Saved bikes (${savedCount})` : `Xe yêu thích (${savedCount})`}
                  </span>
                  <ChevronRight className="ml-auto size-4 text-slate-400" aria-hidden="true" />
                </Link>
              </>
            )}

            <div className="flex min-h-14 items-center gap-3 border-b border-slate-100 px-4 dark:border-slate-800">
              <Globe className="size-5 text-brand-700 dark:text-brand-300" aria-hidden="true" />
              <span className="flex-1 text-sm font-semibold">
                {en ? 'Language' : 'Ngôn ngữ'}
              </span>
              <button
                type="button"
                onClick={() => setLanguage(en ? 'vi' : 'en')}
                className="rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-800 transition hover:bg-brand-100 dark:bg-brand-950/70 dark:text-brand-200 dark:hover:bg-brand-900"
              >
                {en ? 'English' : 'Tiếng Việt'}
              </button>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={isDarkMode}
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="flex min-h-14 w-full items-center gap-3 border-b border-slate-100 px-4 text-sm font-semibold transition hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
            >
              {isDarkMode ? (
                <Moon className="size-5 text-brand-300" aria-hidden="true" />
              ) : (
                <Sun className="size-5 text-brand-700" aria-hidden="true" />
              )}
              <span>{en ? 'Dark appearance' : 'Giao diện tối'}</span>
              <span
                aria-hidden="true"
                className={`ml-auto inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                  isDarkMode ? 'bg-brand-700' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`size-5 rounded-full bg-white shadow-xs transition-transform ${
                    isDarkMode ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                signedOutRef.current = true;
                void logout();
              }}
              className="flex min-h-14 w-full items-center gap-3 px-4 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
            >
              <LogOut className="size-5" aria-hidden="true" />
              <span>{en ? 'Sign out' : 'Đăng xuất'}</span>
            </button>
          </section>
        </aside>

        {/* Right Column: Forms & Saved Vehicles */}
        <div className="space-y-6 lg:col-span-8">
          {/* Profile Details Form */}
          <form
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-6"
            onSubmit={async (event) => {
              event.preventDefault();
              setProfileBusy(true);
              setProfileMessage('');
              setProfileError(false);
              try {
                await api('/customer/profile', { method: 'PATCH', body: JSON.stringify({ fullName, phone }) });
                acceptUser(await authApi.current());
                setProfileMessage(en ? 'Profile updated.' : 'Đã cập nhật hồ sơ.');
              } catch (error) {
                setProfileError(true);
                setProfileMessage(error instanceof Error ? error.message : (en ? 'Could not update profile.' : 'Chưa thể cập nhật hồ sơ.'));
              } finally {
                setProfileBusy(false);
              }
            }}
          >
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className="grid size-9 place-items-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-950/70 dark:text-brand-300">
                <UserRound className="size-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold">{en ? 'Profile details' : 'Thông tin hồ sơ'}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {en ? 'Used to prefill reservations and showroom appointments.' : 'Thông tin liên hệ dùng cho đơn đặt xe và lịch hẹn.'}
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                {en ? 'Full name' : 'Họ và tên'}
                <input
                  required
                  maxLength={120}
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-brand-900"
                />
              </label>

              <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                {en ? 'Phone' : 'Số điện thoại'}
                <input
                  required
                  maxLength={32}
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-brand-900"
                />
              </label>
            </div>

            {profileMessage && (
              <p
                role="status"
                className={`mt-4 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                  profileError
                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                    : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                }`}
              >
                {profileMessage}
              </p>
            )}

            <div className="mt-4 flex justify-end">
              <button
                disabled={profileBusy}
                className="min-h-11 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white transition hover:bg-brand-800 disabled:opacity-60"
              >
                {profileBusy ? (en ? 'Saving…' : 'Đang lưu…') : (en ? 'Save profile' : 'Lưu hồ sơ')}
              </button>
            </div>
          </form>

          {/* Change Password Form */}
          <form
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-6"
            onSubmit={async (event) => {
              event.preventDefault();
              if (newPassword !== confirmNewPassword) {
                setPasswordError(true);
                setPasswordMessage(en ? 'New passwords do not match.' : 'Mật khẩu mới nhập lại không khớp.');
                return;
              }
              setPasswordBusy(true);
              setPasswordMessage('');
              setPasswordError(false);
              try {
                await api('/auth/password/change', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) });
                setPasswordMessage(en ? 'Password updated.' : 'Đã cập nhật mật khẩu.');
                setCurrentPassword('');
                setNewPassword('');
                setConfirmNewPassword('');
              } catch (error) {
                setPasswordError(true);
                setPasswordMessage(error instanceof Error ? error.message : (en ? 'Could not update password.' : 'Chưa thể đổi mật khẩu.'));
              } finally {
                setPasswordBusy(false);
              }
            }}
          >
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className="grid size-9 place-items-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-950/70 dark:text-brand-300">
                <KeyRound className="size-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold">{en ? 'Security & password' : 'Đổi mật khẩu'}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {en ? 'Use at least 8 characters for your new password.' : 'Mật khẩu mới cần tối thiểu 8 ký tự.'}
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 sm:col-span-2">
                {en ? 'Current password' : 'Mật khẩu hiện tại'}
                <input
                  required
                  minLength={8}
                  maxLength={128}
                  type="password"
                  autoComplete="current-password"
                  aria-label={en ? 'Current password' : 'Mật khẩu hiện tại'}
                  placeholder="••••••••"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-brand-900"
                />
              </label>

              <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                {en ? 'New password' : 'Mật khẩu mới'}
                <input
                  required
                  minLength={8}
                  maxLength={128}
                  type="password"
                  autoComplete="new-password"
                  aria-label={en ? 'New password' : 'Mật khẩu mới'}
                  placeholder="••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-brand-900"
                />
              </label>

              <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                {en ? 'Confirm new password' : 'Nhập lại mật khẩu mới'}
                <input
                  required
                  minLength={8}
                  maxLength={128}
                  type="password"
                  autoComplete="new-password"
                  aria-label={en ? 'Confirm new password' : 'Nhập lại mật khẩu mới'}
                  placeholder="••••••••"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-brand-900"
                />
              </label>
            </div>

            {passwordMessage && (
              <p
                role="status"
                className={`mt-4 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                  passwordError
                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                    : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                }`}
              >
                {passwordMessage}
              </p>
            )}

            <div className="mt-4 flex justify-end">
              <button
                disabled={passwordBusy}
                className="min-h-11 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white transition hover:bg-brand-800 disabled:opacity-60"
              >
                {passwordBusy ? (en ? 'Updating…' : 'Đang cập nhật…') : (en ? 'Update password' : 'Cập nhật mật khẩu')}
              </button>
            </div>
          </form>

          {/* Saved Vehicles Section */}
          {isCustomer && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {en ? 'Saved vehicles' : 'Xe yêu thích'}
                </h2>
                <Link
                  to="/catalog"
                  className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
                >
                  {en ? 'Explore more' : 'Xem thêm xe'}
                </Link>
              </div>

              {favoriteModels.length ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {favoriteModels.map((model) => (
                    <Link
                      key={model.id}
                      to={`/products/${model.id}`}
                      className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-2.5 transition hover:border-brand-300 hover:bg-white dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-brand-700 dark:hover:bg-slate-800"
                    >
                      <ImageWithFallback
                        src={model.image ?? ''}
                        alt={en ? model.nameEn ?? model.name : model.name}
                        className="size-20 shrink-0 rounded-xl bg-slate-100 dark:bg-slate-800"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-slate-900 group-hover:text-brand-700 dark:text-slate-100 dark:group-hover:text-brand-300">
                          {en ? model.nameEn ?? model.name : model.name}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {model.brand} · {model.year}
                        </p>
                        <p className="mt-1.5 text-sm font-semibold text-brand-700 dark:text-brand-300">
                          {formatVnd(model.basePrice, language)}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center dark:border-slate-700">
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {en ? 'You have not saved any vehicles yet.' : 'Bạn chưa lưu mẫu xe yêu thích nào.'}
                  </p>
                  <Link
                    to="/catalog"
                    className="mt-3 inline-flex min-h-10 items-center rounded-xl bg-brand-700 px-4 text-xs font-semibold text-white hover:bg-brand-800"
                  >
                    {en ? 'Browse catalog' : 'Khám phá danh mục'}
                  </Link>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
