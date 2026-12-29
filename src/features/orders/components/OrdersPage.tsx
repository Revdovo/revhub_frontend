import { Link, useNavigate } from 'react-router';
import { PackageCheck } from 'lucide-react';

import { useApp } from '../../../context/AppContext';
import { useCustomerServices } from '../../../services/customer/useCustomerServices';
import { useAsyncResource } from '../../../hooks/useAsyncResource';
import {
  formatVnd,
  formatOrderStatus,
  formatDateTime,
} from '../../../utils/formatters';
import type { MotorbikeModel, OrderBooking } from '../../../types';

export const OrdersPage = () => {
  const { language, currentUser } = useApp();
  const en = language === 'en';
  const services = useCustomerServices();
  const navigate = useNavigate();

  // Resources
  const resource = useAsyncResource<OrderBooking[]>(
    () => services.orders.list(),
    [services]
  );
  const catalog = useAsyncResource<MotorbikeModel[]>(
    () => services.catalog.list(),
    [services]
  );

  // Filtered orders for the current user
  const orders = (resource.data ?? []).filter(
    (order) => !currentUser || order.userId === currentUser.id
  );

  const getVehicleName = (order: OrderBooking) => {
    if (!en) return order.vehicleModelName;
    const model = catalog.data?.find((m) => m.id === order.vehicleModelId);
    return model?.nameEn ?? order.vehicleModelName;
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 pb-28">
      {/* Header */}
      <h1 className="text-3xl font-bold">
        {en ? 'Your orders' : 'Đơn hàng của bạn'}
      </h1>
      <p className="mt-2 text-sm text-slate-500">
        {en
          ? 'Track your reservations, deposit status and dealership balance.'
          : 'Theo dõi giữ xe, tình trạng tiền cọc và khoản còn lại tại đại lý.'}
      </p>

      {/* Loading State */}
      {resource.status === 'loading' && (
        <p className="py-10 text-center">
          {en ? 'Loading orders…' : 'Đang tải đơn hàng…'}
        </p>
      )}

      {/* Error State */}
      {resource.status === 'error' && (
        <div className="py-10 text-center">
          <p>{en ? 'Could not load orders.' : 'Chưa tải được đơn hàng.'}</p>
          <button
            onClick={resource.retry}
            className="mt-2 text-blue-700 underline"
          >
            {en ? 'Try again' : 'Thử lại'}
          </button>
        </div>
      )}

      {/* Success State */}
      {resource.status === 'success' &&
        (orders.length ? (
          /* Order List */
          <div className="mt-5 space-y-3">
            {orders.map((order) => (
              <button
                key={order.id}
                onClick={() => navigate(`/orders/${order.id}`)}
                className="flex w-full items-center gap-4 rounded-2xl border border-slate-200 bg-white p-3 text-left transition hover:border-brand-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-brand-700"
              >
                <img
                  src={order.vehicleImage}
                  alt=""
                  className="size-20 rounded-xl bg-slate-100 object-cover dark:bg-slate-800"
                />

                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-slate-900 dark:text-slate-100">
                    {getVehicleName(order)}
                  </span>
                  <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                    {order.orderCode} · {formatOrderStatus(order.status, language)}
                  </span>
                  <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                    {formatDateTime(order.createdAt, language)}
                  </span>
                  <span className="mt-2 block text-sm font-semibold text-brand-700 dark:text-brand-300">
                    {formatVnd(order.totalPrice, language)}
                  </span>
                  <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                    {order.status === 'CANCELLED'
                      ? order.refundRequest?.status === 'REFUNDED'
                        ? (en ? 'Reservation cancelled · Deposit refunded' : 'Đơn đã hủy · Đã hoàn tiền cọc')
                        : (en ? 'Reservation cancelled' : 'Đơn đã hủy')
                      : order.status === 'COMPLETED'
                        ? (en ? 'Paid in full' : 'Đã thanh toán đầy đủ')
                        : ['DOCS_PROCESSING', 'READY_FOR_HANDOVER'].includes(order.status)
                          ? (en
                              ? `Deposit paid: ${formatVnd(order.depositAmount, language)} · Dealership balance settled`
                              : `Đã thanh toán cọc: ${formatVnd(order.depositAmount, language)} · Đã thanh toán phần còn lại tại đại lý`)
                          : `${order.status === 'PENDING' ? (en ? 'Deposit due' : 'Cọc cần thanh toán') : (en ? 'Deposit paid' : 'Đã thanh toán cọc')}: ${formatVnd(order.depositAmount, language)} · ${en ? 'Due at dealership' : 'Còn tại đại lý'}: ${formatVnd(order.remainingBalance ?? Math.max(0, order.totalPrice - order.depositAmount), language)}`}
                  </span>
                  {order.refundRequest && order.status === 'DEPOSITED' && (
                    <span className="mt-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                      {order.refundRequest.status === 'PENDING'
                        ? (en ? 'Refund pending review' : 'Chờ duyệt hoàn cọc')
                        : order.refundRequest.status === 'PROCESSING'
                          ? (en ? 'Refund processing' : 'Đang hoàn cọc')
                          : order.refundRequest.status === 'REJECTED'
                            ? (en ? 'Refund rejected' : 'Từ chối hoàn cọc')
                            : (en ? 'Refund failed' : 'Hoàn cọc lỗi')}
                    </span>
                  )}
                </span>

                <PackageCheck className="size-5 shrink-0 text-brand-700 dark:text-brand-300" />
              </button>
            ))}
          </div>
        ) : (
          /* Empty State */
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">
              {en ? 'No orders yet' : 'Bạn chưa có đơn hàng'}
            </h2>
            <Link
              to="/catalog"
              className="mt-4 inline-block rounded-xl bg-brand-700 px-5 py-3 text-sm font-semibold text-white hover:bg-brand-800"
            >
              {en ? 'Browse catalog' : 'Khám phá xe'}
            </Link>
          </div>
        ))}
    </div>
  );
};
