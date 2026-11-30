import { useNavigate } from 'react-router';
import { ArrowLeft, Globe, LogOut, Menu, Moon, Sun } from 'lucide-react';

import { useApp } from '../../../context/AppContext';
import { TRANSLATIONS, type TranslationKey } from '../../../utils/translations';
import { NotificationBell } from '../../../components/NotificationBell';

interface StaffTopbarProps {
  onMenuClick: () => void;
  title: TranslationKey;
}

export const StaffTopbar = ({ onMenuClick, title }: StaffTopbarProps) => {
  const {
    currentUser,
    logout,
    language,
    setLanguage,
    isDarkMode,
    setIsDarkMode,
  } = useApp();

  const navigate = useNavigate();
  const en = language === 'en';

  const signOut = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-3 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95 sm:px-5">
      {/* Left: Menu Trigger & Page Title */}
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label={en ? 'Open staff menu' : 'Mở menu nhân viên'}
          className="grid size-10 shrink-0 place-items-center rounded-xl text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 md:hidden"
        >
          <Menu className="size-5" />
        </button>

        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
            {TRANSLATIONS[language][title]}
          </p>
          <p className="hidden truncate text-xs text-slate-500 sm:block">
            {currentUser?.name ?? (en ? 'Staff' : 'Nhân viên')}
          </p>
        </div>
      </div>

      {/* Right: Quick Actions */}
      <div className="flex shrink-0 items-center gap-1">
        <NotificationBell />
        {/* Back to Shop */}
        <button
          type="button"
          onClick={() => navigate('/')}
          className="hidden h-10 items-center gap-2 rounded-lg px-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 sm:inline-flex"
        >
          <ArrowLeft className="size-4" />
          {en ? 'Back to shop' : 'Về cửa hàng'}
        </button>

        {/* Language Switch */}
        <button
          type="button"
          onClick={() => setLanguage(en ? 'vi' : 'en')}
          aria-label={en ? 'Switch to Vietnamese' : 'Switch to English'}
          className="inline-flex h-10 items-center gap-1 rounded-lg px-2 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Globe className="size-4" />
          {language.toUpperCase()}
        </button>

        {/* Theme Toggle */}
        <button
          type="button"
          onClick={() => setIsDarkMode(!isDarkMode)}
          aria-label={en ? 'Toggle appearance' : 'Đổi giao diện'}
          className="grid size-10 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {isDarkMode ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </button>

        {/* Logout */}
        <button
          type="button"
          onClick={signOut}
          aria-label={en ? 'Sign out' : 'Đăng xuất'}
          className="grid size-10 place-items-center rounded-lg text-slate-600 hover:bg-rose-50 hover:text-rose-700 dark:text-slate-300 dark:hover:bg-rose-950/40"
        >
          <LogOut className="size-4" />
        </button>
      </div>
    </header>
  );
};
