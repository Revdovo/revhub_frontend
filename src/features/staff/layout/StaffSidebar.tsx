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

interface StaffNavGroup {
  titleVi: string;
  titleEn: string;
  items: StaffNavItem[];
}

const ADMIN_NAV_GROUPS: StaffNavGroup[] = [
  {
    titleVi: 'Tổng quan & Vận hành',
    titleEn: 'Overview & Ops',
    items: [
      { to: '/staff/admin/overview', label: 'staffOverview', icon: LayoutDashboard },
      { to: '/staff/seller/chats', label: 'staffChats', icon: MessageCircle },
      { to: '/staff/admin/orders', label: 'staffOrders', icon: Package },
    ],
  },
  {
    titleVi: 'Sản phẩm & Kho VIN',
    titleEn: 'Catalog & Inventory',
    items: [
      { to: '/staff/admin/inventory', label: 'staffInventory', icon: Bike },
      { to: '/staff/admin/products', label: 'staffProducts', icon: ShoppingCart },
      { to: '/staff/admin/incomplete-products', label: 'staffIncompleteProducts', icon: ListChecks },
    ],
  },
  {
    titleVi: 'Khách hàng & CRM',
    titleEn: 'Customers & CRM',
    items: [
      { to: '/staff/admin/customers', label: 'staffCustomers', icon: Users },
      { to: '/staff/admin/leads', label: 'staffLeads', icon: UserRoundSearch },
      { to: '/staff/admin/test-rides', label: 'staffTestRides', icon: Clock3 },
      { to: '/staff/admin/refunds', label: 'staffRefunds', icon: FileCheck2 },
    ],
  },
  {
    titleVi: 'Quản trị & Cấu hình',
    titleEn: 'Admin & Settings',
    items: [
      { to: '/staff/admin/staff', label: 'staffTeam', icon: BriefcaseBusiness },
      { to: '/staff/admin/approvals', label: 'staffApprovals', icon: FileCheck2 },
      { to: '/staff/admin/activity', label: 'staffActivity', icon: Activity },
      { to: '/staff/admin/settings', label: 'staffSettings', icon: Settings2 },
      { to: '/staff/admin/chatbot', label: 'staffChatbotSettings', icon: Settings2 },
    ],
  },
];

const SELLER_NAV_GROUPS: StaffNavGroup[] = [
  {
    titleVi: 'Công việc hàng ngày',
    titleEn: 'Daily workspace',
    items: [
      { to: '/staff/seller/today', label: 'staffToday', icon: Clock3 },
      { to: '/staff/seller/chats', label: 'staffChats', icon: MessageCircle },
      { to: '/staff/seller/inventory', label: 'staffInventory', icon: Bike },
      { to: '/staff/seller/customers', label: 'staffCustomers', icon: Users },
      { to: '/staff/seller/orders', label: 'staffOrders', icon: Package },
    ],
  },
];

export const StaffSidebar = ({ mobileOpen, onClose }: StaffSidebarProps) => {
  const { role, language } = useApp();
  const en = language === 'en';

  const groups = role === 'ADMIN' ? ADMIN_NAV_GROUPS : SELLER_NAV_GROUPS;
  const roleTitle = role === 'ADMIN' ? (en ? 'ADMIN' : 'QUẢN TRỊ') : en ? 'SELLER' : 'NHÂN VIÊN';

  return (
    <>
      {mobileOpen && (
        <button
          aria-label={en ? 'Close menu' : 'Đóng menu'}
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-950/40 md:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[17rem] flex-col border-r border-slate-800 bg-brand-950 text-white transition-transform duration-200 motion-reduce:transition-none md:static md:z-auto md:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
          <span className="grid size-9 place-items-center rounded-xl bg-brand-600 text-lg font-black shadow-xs">
            R
          </span>
          <div>
            <p className="font-bold leading-tight">RevHub</p>
            <p className="text-[11px] text-brand-200/75">{en ? 'Operations' : 'Vận hành'}</p>
          </div>
        </div>

        <div className="border-b border-white/10 px-5 py-3.5">
          <span className="rounded-md bg-white/10 px-2 py-1 text-[10px] font-bold tracking-[.16em] text-brand-100">
            {roleTitle}
          </span>
          <p className="mt-2 text-sm font-semibold">{en ? 'Workspace' : 'Không gian làm việc'}</p>
        </div>

        <nav aria-label={en ? 'Staff navigation' : 'Điều hướng nhân viên'} className="flex-1 space-y-4 overflow-y-auto p-3">
          {groups.map((group) => (
            <div key={group.titleEn} className="space-y-1">
              <p className="px-3 pb-1 pt-1 text-[10px] font-bold uppercase tracking-[.16em] text-brand-200/55">
                {en ? group.titleEn : group.titleVi}
              </p>
              {group.items.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 ${
                      isActive
                        ? 'bg-brand-600 text-white shadow-xs'
                        : 'text-brand-100/75 hover:bg-white/10 hover:text-white'
                    }`
                  }
                >
                  <Icon aria-hidden="true" className="size-[18px] shrink-0" />
                  <span>{TRANSLATIONS[language][label]}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="border-t border-white/10 px-4 py-3">
          <Link
            to="/"
            onClick={onClose}
            className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-brand-100/80 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
          >
            <span aria-hidden="true">←</span>
            {en ? 'Back to shop' : 'Về cửa hàng'}
          </Link>
          <p className="mt-1 px-2 text-[10px] text-brand-200/50">
            {en ? 'RevHub staff portal' : 'Cổng vận hành RevHub'}
          </p>
        </div>
      </aside>
    </>
  );
};
