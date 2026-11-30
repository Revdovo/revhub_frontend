import { Link, NavLink } from 'react-router';
import {
  Activity,
  Bike,
  BriefcaseBusiness,
  Clock3,
  FileCheck2,
  LayoutDashboard,
  ListChecks,
  MessageCircle,
  Package,
  Settings2,
  ShoppingCart,
  Users,
  UserRoundSearch,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import { useApp } from '../../../context/AppContext';
import { TRANSLATIONS, type TranslationKey } from '../../../utils/translations';

interface StaffSidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
}

interface StaffNavItem {
  to: string;
  label: TranslationKey;
  icon: LucideIcon;
}

const ADMIN_NAV_ITEMS: StaffNavItem[] = [
  { to: '/staff/seller/chats', label: 'staffChats', icon: MessageCircle },
  { to: '/staff/admin/overview', label: 'staffOverview', icon: LayoutDashboard },
  { to: '/staff/admin/orders', label: 'staffOrders', icon: Package },
  { to: '/staff/admin/inventory', label: 'staffInventory', icon: Bike },
  { to: '/staff/admin/products', label: 'staffProducts', icon: ShoppingCart },
  { to: '/staff/admin/incomplete-products', label: 'staffIncompleteProducts', icon: ListChecks },
  { to: '/staff/admin/customers', label: 'staffCustomers', icon: Users },
  { to: '/staff/admin/leads', label: 'staffLeads', icon: UserRoundSearch },
  { to: '/staff/admin/test-rides', label: 'staffTestRides', icon: Clock3 },
  { to: '/staff/admin/refunds', label: 'staffRefunds', icon: FileCheck2 },
  { to: '/staff/admin/staff', label: 'staffTeam', icon: BriefcaseBusiness },
  { to: '/staff/admin/approvals', label: 'staffApprovals', icon: FileCheck2 },
  { to: '/staff/admin/activity', label: 'staffActivity', icon: Activity },
  { to: '/staff/admin/settings', label: 'staffSettings', icon: Settings2 },
  { to: '/staff/admin/chatbot', label: 'staffChatbotSettings', icon: Settings2 },
];

const SELLER_NAV_ITEMS: StaffNavItem[] = [
  { to: '/staff/seller/today', label: 'staffToday', icon: Clock3 },
  { to: '/staff/seller/chats', label: 'staffChats', icon: MessageCircle },
  { to: '/staff/seller/inventory', label: 'staffInventory', icon: Bike },
  { to: '/staff/seller/customers', label: 'staffCustomers', icon: Users },
  { to: '/staff/seller/orders', label: 'staffOrders', icon: Package },
];

export const StaffSidebar = ({ mobileOpen, onClose }: StaffSidebarProps) => {
  const { role, language } = useApp();
  const en = language === 'en';

  const items = role === 'ADMIN' ? ADMIN_NAV_ITEMS : SELLER_NAV_ITEMS;
  const roleTitle =
    role === 'ADMIN'
      ? en ? 'ADMIN' : 'QUẢN TRỊ'
      : en ? 'SELLER' : 'NHÂN VIÊN';

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <button
          aria-label={en ? 'Close menu' : 'Đóng menu'}
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-950/40 md:hidden"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[17rem] flex-col border-r border-slate-800 bg-[#102c4a] text-white transition-transform duration-200 motion-reduce:transition-none md:static md:z-auto md:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
          <span className="grid size-9 place-items-center rounded-xl bg-blue-500 text-lg font-black">
            R
          </span>
          <div>
            <p className="font-bold leading-tight">RevHub</p>
            <p className="text-[11px] text-blue-100/70">
              {en ? 'Operations' : 'Vận hành'}
            </p>
          </div>
        </div>

        {/* Role Badge Section */}
        <div className="border-b border-white/10 px-5 py-4">
          <span className="rounded-md bg-white/10 px-2 py-1 text-[10px] font-bold tracking-[.16em] text-blue-100">
            {roleTitle}
          </span>
          <p className="mt-2 text-sm font-semibold">
            {en ? 'Workspace' : 'Không gian làm việc'}
          </p>
        </div>

        {/* Navigation Links */}
        <nav
          aria-label={en ? 'Staff navigation' : 'Điều hướng nhân viên'}
          className="flex-1 space-y-1 overflow-y-auto p-3"
        >
          <p className="px-3 pb-2 pt-1 text-[10px] font-bold uppercase tracking-[.16em] text-blue-100/55">
            {en ? 'Workspace' : 'Công việc'}
          </p>

          {items.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onClose}
              className={({ isActive }) =>
                `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 ${
                  isActive
                    ? 'bg-blue-500 text-white shadow-sm'
                    : 'text-blue-50/75 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon aria-hidden="true" className="size-[18px] shrink-0" />
              <span>{TRANSLATIONS[language][label]}</span>
            </NavLink>
          ))}
        </nav>

        {/* Footer Area */}
        <div className="border-t border-white/10 px-4 py-3">
          <Link
            to="/"
            onClick={onClose}
            className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-blue-50/80 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
          >
            <span aria-hidden="true">←</span>
            {en ? 'Back to shop' : 'Về cửa hàng'}
          </Link>
          <p className="mt-1 px-2 text-[10px] text-blue-100/50">
            {en ? 'RevHub staff portal' : 'Cổng vận hành RevHub'}
          </p>
        </div>
      </aside>
    </>
  );
};
