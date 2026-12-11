import { Link, NavLink } from 'react-router';
import { Bike, Globe, Home, LogIn, LogOut, Moon, ShieldCheck, ShoppingBag, Sun, UserRound } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NotificationBell } from './NotificationBell';

export const Header = () => {
  const { currentUser, role, logout, language, setLanguage, isDarkMode, setIsDarkMode, setActiveModal, cartCount } = useApp();
  const en = language === 'en';
  const items = [
    ['/', en ? 'Home' : 'Trang chủ', Home],
    ['/catalog', en ? 'Catalog' : 'Danh mục', Bike],
    ['/cart', en ? 'Cart' : 'Giỏ hàng', ShoppingBag],
    ['/account', en ? 'Account' : 'Tài khoản', UserRound],
  ] as const;

  return (
    <header className="z-40 shrink-0 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex min-h-11 items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-brand-800 text-lg font-black text-white shadow-xs">R</span>
          <span>
            <span className="block text-lg font-bold leading-tight">RevHub</span>
            <span className="hidden text-[11px] text-slate-500 dark:text-slate-400 sm:block">
              {en ? 'Motorcycle marketplace' : 'Chợ xe máy trực tuyến'}
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label={en ? 'Main navigation' : 'Điều hướng chính'}>
          {items.map(([href, label, Icon]) => (
            <NavLink
              key={href}
              to={href}
              end={href === '/'}
              className={({ isActive }) =>
                `relative inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-50 text-brand-800 dark:bg-brand-950/70 dark:text-brand-200'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`
              }
            >
              <Icon className="size-4" aria-hidden="true" />
              <span>{label}</span>
              {href === '/cart' && cartCount > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand-700 px-1.5 text-[10px] font-bold text-white">
                  {cartCount}
                </span>
              )}
            </NavLink>
          ))}
          {(role === 'SALE' || role === 'ADMIN') && (
            <NavLink
              to="/staff"
              className={({ isActive }) =>
                `inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-50 text-brand-800 dark:bg-brand-950/70 dark:text-brand-200'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`
              }
            >
              <ShieldCheck className="size-4" aria-hidden="true" />
              {en ? 'Staff' : 'Vận hành'}
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-1">
          {currentUser && (
            <>
              <span className="hidden max-w-28 truncate text-xs text-slate-500 dark:text-slate-400 lg:block">
                {currentUser.name}
              </span>
              <NotificationBell />
            </>
          )}
          <button
            type="button"
            onClick={() => setLanguage(en ? 'vi' : 'en')}
            aria-label={en ? 'Switch to Vietnamese' : 'Switch to English'}
            className="inline-flex h-10 items-center gap-1 rounded-lg px-2 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Globe className="size-4" aria-hidden="true" />
            {language.toUpperCase()}
          </button>
          <button
            type="button"
            onClick={() => setIsDarkMode(!isDarkMode)}
            aria-label={en ? 'Toggle appearance' : 'Đổi giao diện'}
            className="grid size-10 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {isDarkMode ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}
          </button>
          {currentUser ? (
            <button
              type="button"
              onClick={logout}
              title={en ? 'Sign out' : 'Đăng xuất'}
              aria-label={en ? 'Sign out' : 'Đăng xuất'}
              className="hidden size-10 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 sm:grid"
            >
              <LogOut className="size-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveModal('login')}
              className="grid size-10 place-items-center rounded-lg bg-brand-700 text-white hover:bg-brand-800"
              aria-label={en ? 'Sign in' : 'Đăng nhập'}
            >
              <LogIn className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
