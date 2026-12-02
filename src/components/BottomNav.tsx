import { NavLink } from 'react-router';
import { Home, Bike, ShoppingBag, UserRound, LayoutDashboard } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { CartItem } from '../services/customer/contracts';
import { useCustomerServices } from '../services/customer/useCustomerServices';
import { useAsyncResource } from '../hooks/useAsyncResource';

export const BottomNav = () => {
  const { language, role } = useApp();
  const service = useCustomerServices();
  const cart = useAsyncResource<CartItem[]>(
    () => (role === 'CUST' ? service.cart.list() : Promise.resolve([])),
    [service, role],
  );
  const en = language === 'en';
  const count = role === 'CUST' ? (cart.data?.length ?? 0) : 0;
  const isStaff = role === 'SALE' || role === 'ADMIN';
  const items = isStaff
    ? ([['/', en ? 'Home' : 'Trang chủ', Home], ['/catalog', en ? 'Catalog' : 'Danh mục', Bike], ['/staff', en ? 'Staff' : 'Vận hành', LayoutDashboard], ['/account', en ? 'Account' : 'Tài khoản', UserRound]] as const)
    : ([['/', en ? 'Home' : 'Trang chủ', Home], ['/catalog', en ? 'Catalog' : 'Danh mục', Bike], ['/cart', en ? 'Cart' : 'Giỏ hàng', ShoppingBag], ['/account', en ? 'Account' : 'Tài khoản', UserRound]] as const);
  return <nav aria-label={en ? 'Main navigation' : 'Điều hướng chính'} className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-2 backdrop-blur-lg dark:border-slate-800 dark:bg-slate-950/95 md:hidden"><div className="mx-auto flex max-w-lg items-center justify-around">{items.map(([href, label, Icon]) => <NavLink key={href} to={href} className={({ isActive }) => `relative flex min-w-[4.25rem] flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-[10px] font-medium ${isActive ? 'text-blue-700' : 'text-slate-500'}`}><span className="relative"><Icon aria-hidden="true" size={20} />{href === '/cart' && count > 0 && <span className="absolute -right-2 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-blue-700 px-1 text-[9px] font-bold text-white">{count}</span>}</span><span>{label}</span></NavLink>)}</div></nav>;
};
