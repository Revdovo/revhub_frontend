import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';

import { useApp } from '../../../context/AppContext';
import { TRANSLATIONS, type TranslationKey } from '../../../utils/translations';
import { LoginModal } from '../../auth/components/LoginModal';
import { StaffSidebar } from './StaffSidebar';
import { StaffTopbar } from './StaffTopbar';

const TITLE_BY_PATH: Array<[string, TranslationKey]> = [
  // Seller routes
  ['/staff/seller/today', 'staffToday'],
  ['/staff/seller/chats', 'staffChats'],
  ['/staff/seller/inventory', 'staffInventory'],
  ['/staff/seller/holds', 'staffInventory'],
  ['/staff/seller/customers', 'staffCustomers'],
  ['/staff/seller/orders', 'staffOrders'],

  // Admin routes
  ['/staff/admin/overview', 'staffOverview'],
  ['/staff/admin/orders', 'staffOrders'],
  ['/staff/admin/inventory', 'staffInventory'],
  ['/staff/admin/products', 'staffProducts'],
  ['/staff/admin/incomplete-products', 'staffIncompleteProducts'],
  ['/staff/admin/customers', 'staffCustomers'],
  ['/staff/admin/leads', 'staffLeads'],
  ['/staff/admin/test-rides', 'staffTestRides'],
  ['/staff/admin/refunds', 'staffRefunds'],
  ['/staff/admin/staff', 'staffTeam'],
  ['/staff/admin/approvals', 'staffApprovals'],
  ['/staff/admin/activity', 'staffActivity'],
  ['/staff/admin/settings', 'staffSettings'],
  ['/staff/admin/chatbot', 'staffChatbotSettings'],
];

export const StaffShell = () => {
  const { isDarkMode, activeModal, setActiveModal } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const title =
    TITLE_BY_PATH.find(([path]) => location.pathname.startsWith(path))?.[1] ??
    'staffPortal';

  const themeClasses = isDarkMode
    ? 'dark bg-slate-950 text-slate-100'
    : 'bg-slate-50 text-slate-900';

  return (
    <div className={`flex h-dvh overflow-hidden font-sans antialiased ${themeClasses}`}>
      <StaffSidebar
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <StaffTopbar
          title={title}
          onMenuClick={() => setMobileOpen(true)}
        />

        <main
          id="staff-main"
          tabIndex={-1}
          className="min-h-0 flex-1 overflow-y-auto outline-none"
        >
          <Outlet />
        </main>
      </div>

      {activeModal === 'login' && (
        <LoginModal onClose={() => setActiveModal(null)} />
      )}
    </div>
  );
};

export const StaffWelcomePage = () => {
  const { language, activeModal, setActiveModal } = useApp();
  const en = language === 'en';

  return (
    <main className="grid min-h-dvh place-items-center bg-slate-50 px-4 dark:bg-slate-950">
      <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand-800 text-xl font-black text-white">
          R
        </span>

        <h1 className="mt-5 text-2xl font-bold">
          {TRANSLATIONS[language].staffPortal}
        </h1>

        <p className="mt-2 text-sm leading-6 text-slate-500">
          {en
            ? 'This workspace is for RevHub sellers and administrators. Sign in with a staff account to continue.'
            : 'Không gian này dành cho nhân viên bán hàng và quản trị RevHub. Hãy đăng nhập bằng tài khoản nhân viên để tiếp tục.'}
        </p>

        <button
          type="button"
          onClick={() => setActiveModal('login')}
          className="mt-6 h-11 w-full rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white transition hover:bg-brand-800"
        >
          {TRANSLATIONS[language].staffChooseDemoRole}
        </button>

        <Link
          to="/"
          className="mt-4 inline-block text-sm font-semibold text-brand-700 dark:text-brand-300"
        >
          {TRANSLATIONS[language].staffBackToShop}
        </Link>
      </section>

      {activeModal === 'login' && (
        <LoginModal onClose={() => setActiveModal(null)} />
      )}
    </main>
  );
};
