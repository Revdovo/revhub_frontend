import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router';
import { AppProvider, useApp } from './context/AppContext';
import { CustomerShell } from './components/CustomerShell';
import { CustomerRouteGuard } from './components/CustomerRouteGuard';
import { CustomerServicesProvider } from './services/customer/CustomerServicesProvider';
const CatalogPage = lazy(() => import('./features/catalog').then((m) => ({ default: m.CatalogPage })));
const HomePage = lazy(() => import('./features/home').then((m) => ({ default: m.HomePage })));
const MotorbikeDetailPage = lazy(() => import('./features/catalog/components/MotorbikeDetailPage').then((m) => ({ default: m.MotorbikeDetailPage })));
const CartPage = lazy(() => import('./features/cart/components/CartPage').then((m) => ({ default: m.CartPage })));
const CheckoutPage = lazy(() => import('./features/booking/components/CheckoutPage').then((m) => ({ default: m.CheckoutPage })));
const LocalPaymentDemoPage = lazy(() => import('./features/booking/components/LocalPaymentDemoPage').then((m) => ({ default: m.LocalPaymentDemoPage })));
const OrdersPage = lazy(() => import('./features/orders').then((m) => ({ default: m.OrdersPage })));
const OrderDetailPage = lazy(() => import('./features/orders/components/OrderDetailPage').then((m) => ({ default: m.OrderDetailPage })));
const AccountPage = lazy(() => import('./features/account/components/AccountPage').then((m) => ({ default: m.AccountPage })));
const PasswordResetPage = lazy(() => import('./features/auth/components/PasswordResetPage').then((m) => ({ default: m.PasswordResetPage })));
const NotFoundPage = lazy(() => import('./features/shared/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));
const StaffShell = lazy(() => import('./features/staff/layout/StaffShell').then((m) => ({ default: m.StaffShell })));
const StaffWelcomePage = lazy(() => import('./features/staff/layout/StaffShell').then((m) => ({ default: m.StaffWelcomePage })));
import { StaffServicesProvider } from './services/staff/StaffServicesProvider';
import { StaffRouteGuard } from './features/staff/shared/StaffRouteGuard';
const StaffNotFoundPage = lazy(() => import('./features/staff/shared/StaffNotFoundPage').then((m) => ({ default: m.StaffNotFoundPage })));
const TodayPage = lazy(() => import('./features/staff/seller/pages/TodayPage').then((m) => ({ default: m.TodayPage })));
const SellerInventoryPage = lazy(() => import('./features/staff/seller/pages/InventoryPage').then((m) => ({ default: m.SellerInventoryPage })));
const HoldPaymentPage = lazy(() => import('./features/staff/seller/pages/HoldPaymentPage').then((m) => ({ default: m.HoldPaymentPage })));
const SellerCustomersPage = lazy(() => import('./features/staff/seller/pages/CustomersPage').then((m) => ({ default: m.SellerCustomersPage })));
const CustomerDetailPage = lazy(() => import('./features/staff/seller/pages/CustomerDetailPage').then((m) => ({ default: m.CustomerDetailPage })));
const SellerOrdersPage = lazy(() => import('./features/staff/seller/pages/OrdersPage').then((m) => ({ default: m.SellerOrdersPage })));
const SellerOrderDetailPage = lazy(() => import('./features/staff/seller/pages/OrderDetailPage').then((m) => ({ default: m.SellerOrderDetailPage })));
const SellerChatsPage = lazy(() => import('./features/staff/seller/pages/ChatsPage').then((m) => ({ default: m.SellerChatsPage })));
const OverviewPage = lazy(() => import('./features/staff/admin/pages/OverviewPage').then((m) => ({ default: m.OverviewPage })));
const AdminOrdersPage = lazy(() => import('./features/staff/admin/pages/OrdersPage').then((m) => ({ default: m.AdminOrdersPage })));
const AdminOrderDetailPage = lazy(() => import('./features/staff/admin/pages/OrderDetailPage').then((m) => ({ default: m.AdminOrderDetailPage })));
const AdminInventoryPage = lazy(() => import('./features/staff/admin/pages/InventoryPage').then((m) => ({ default: m.AdminInventoryPage })));
const ProductsPage = lazy(() => import('./features/staff/admin/pages/ProductsPage').then((m) => ({ default: m.ProductsPage })));
const IncompleteProductsPage = lazy(() => import('./features/staff/admin/pages/IncompleteProductsPage').then((m) => ({ default: m.IncompleteProductsPage })));
const ProductDetailPage = lazy(() => import('./features/staff/admin/pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage })));
const AdminCustomersPage = lazy(() => import('./features/staff/admin/pages/CustomersPage').then((m) => ({ default: m.AdminCustomersPage })));
const LeadsPage = lazy(() => import('./features/staff/admin/pages/LeadsPage').then((m) => ({ default: m.LeadsPage })));
const StaffPage = lazy(() => import('./features/staff/admin/pages/StaffPage').then((m) => ({ default: m.StaffPage })));
const ApprovalsPage = lazy(() => import('./features/staff/admin/pages/ApprovalsPage').then((m) => ({ default: m.ApprovalsPage })));
const ActivityPage = lazy(() => import('./features/staff/admin/pages/ActivityPage').then((m) => ({ default: m.ActivityPage })));
const SettingsPage = lazy(() => import('./features/staff/admin/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const ChatbotSettingsPage = lazy(() => import('./features/staff/admin/pages/ChatbotSettingsPage').then((m) => ({ default: m.ChatbotSettingsPage })));
const TestRideRequestsPage = lazy(() => import('./features/staff/admin/pages/TestRideRequestsPage').then((m) => ({ default: m.TestRideRequestsPage })));
const RefundRequestsPage = lazy(() => import('./features/staff/admin/pages/RefundRequestsPage').then((m) => ({ default: m.RefundRequestsPage })));

function RouteLoading() {
  return <div className="grid min-h-[40vh] place-items-center text-sm text-slate-500">Đang tải trang…</div>;
}

function StaffPortal() {
  const { role, authReady } = useApp();
  if (authReady === false) return <RouteLoading />;
  if (role !== 'SALE' && role !== 'ADMIN') return <StaffWelcomePage />;
  return <StaffServicesProvider><StaffShell /></StaffServicesProvider>;
}

function StaffLanding() {
  const { role } = useApp();
  return <Navigate to={role === 'ADMIN' ? '/staff/admin/overview' : '/staff/seller/today'} replace />;
}

function AppRoutes() {
  return <Suspense fallback={<RouteLoading />}><Routes>
    <Route path="/reset-password" element={<PasswordResetPage />} />
    <Route element={<CustomerServicesProvider><CustomerShell><Outlet /></CustomerShell></CustomerServicesProvider>}>
      <Route path="/" element={<HomePage />} />
      <Route path="/catalog" element={<CatalogPage />} />
      <Route path="/products/:modelId" element={<MotorbikeDetailPage />} />
      <Route element={<CustomerRouteGuard />}>
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout/:modelId" element={<CheckoutPage />} />
        <Route path="/payment-demo/:orderId" element={<LocalPaymentDemoPage />} />
        <Route path="/orders" element={<OrdersPage />} />
        <Route path="/orders/:orderId" element={<OrderDetailPage />} />
      </Route>
      <Route path="/account" element={<AccountPage />} />
      <Route path="/not-found" element={<NotFoundPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Route>
    <Route path="/staff" element={<StaffPortal />}>
      <Route index element={<StaffLanding />} />
      <Route path="seller" element={<StaffRouteGuard allowedRoles={['SALE', 'ADMIN']} />}>
        <Route index element={<Navigate to="today" replace />} />
        <Route path="today" element={<TodayPage />} />
        <Route path="chats" element={<SellerChatsPage />} />
        <Route path="inventory" element={<SellerInventoryPage />} />
        <Route path="inventory/:vinId" element={<SellerInventoryPage />} />
        <Route path="holds/:holdId" element={<HoldPaymentPage />} />
        <Route path="customers" element={<SellerCustomersPage />} />
        <Route path="customers/:customerId" element={<CustomerDetailPage />} />
        <Route path="orders" element={<SellerOrdersPage />} />
        <Route path="orders/:orderId" element={<SellerOrderDetailPage />} />
      </Route>
      <Route path="admin" element={<StaffRouteGuard allowedRoles={['ADMIN']} />}>
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<OverviewPage />} />
        <Route path="orders" element={<AdminOrdersPage />} />
        <Route path="orders/:orderId" element={<AdminOrderDetailPage />} />
        <Route path="inventory" element={<AdminInventoryPage />} />
        <Route path="inventory/:vinId" element={<AdminInventoryPage />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="incomplete-products" element={<IncompleteProductsPage />} />
        <Route path="products/:productId" element={<ProductDetailPage />} />
        <Route path="customers" element={<AdminCustomersPage />} />
        <Route path="customers/:customerId" element={<AdminCustomersPage />} />
        <Route path="leads" element={<LeadsPage />} />
        <Route path="leads/:customerId" element={<LeadsPage />} />
        <Route path="test-rides" element={<TestRideRequestsPage />} />
        <Route path="refunds" element={<RefundRequestsPage />} />
        <Route path="staff" element={<StaffPage />} />
        <Route path="approvals" element={<ApprovalsPage />} />
        <Route path="activity" element={<ActivityPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="chatbot" element={<ChatbotSettingsPage />} />
      </Route>
      <Route path="*" element={<StaffNotFoundPage />} />
    </Route>
  </Routes></Suspense>;
}

export default function App() {
  return <BrowserRouter><AppProvider><AppRoutes /></AppProvider></BrowserRouter>;
}
