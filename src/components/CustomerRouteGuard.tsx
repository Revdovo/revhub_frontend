import { Link, Outlet } from 'react-router';
import { useApp } from '../context/AppContext';

export function CustomerRouteGuard() {
  const { currentUser, role, language, authReady, setActiveModal } = useApp();
  const en = language === 'en';

  if (authReady === false) {
    return <div className="grid min-h-[40vh] place-items-center text-sm text-slate-500">{en ? 'Checking session…' : 'Đang kiểm tra phiên đăng nhập…'}</div>;
  }

  if (!currentUser) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          {en ? 'Sign in to continue' : 'Đăng nhập để tiếp tục'}
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          {en
            ? 'Please sign in with a customer account to access your cart, checkout, and orders.'
            : 'Vui lòng đăng nhập bằng tài khoản khách hàng để xem giỏ hàng, đặt cọc và theo dõi đơn hàng.'}
        </p>
        <button
          type="button"
          onClick={() => setActiveModal('login')}
          className="mt-5 h-11 rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800"
        >
          {en ? 'Sign in' : 'Đăng nhập'}
        </button>
      </main>
    );
  }

  if (role === 'SALE' || role === 'ADMIN') {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          {en ? 'Customer-only area' : 'Khu vực dành cho khách hàng'}
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          {en
            ? 'You are signed in with a staff account. Use the Staff Portal to manage orders and inventory.'
            : 'Bạn đang đăng nhập bằng tài khoản nhân viên. Hãy truy cập Cổng vận hành để quản lý đơn hàng và tồn kho.'}
        </p>
        <Link
          to="/staff"
          className="mt-5 inline-flex h-11 items-center rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800"
        >
          {en ? 'Open Staff Portal' : 'Mở Cổng vận hành'}
        </Link>
      </main>
    );
  }

  return <Outlet />;
}
