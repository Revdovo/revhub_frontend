import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { useEffect, useState } from 'react';
import { ArrowLeft, Check } from 'lucide-react';

import { useApp } from '../../../context/AppContext';
import { useCustomerServices } from '../../../services/customer/useCustomerServices';
import { useAsyncResource } from '../../../hooks/useAsyncResource';
import {
  formatVnd,
  formatVehicleColor,
  formatOrderStatus,
  formatDateTime,
  formatProvince,
} from '../../../utils/formatters';
import type { MotorbikeModel, OrderBooking } from '../../../types';
import { ReviewForm } from './ReviewForm';
import { api } from '../../../services/apiClient';
import { ImageWithFallback } from '../../../components/ui/ImageWithFallback';
import { StatusBadge } from '../../../components/ui/StatusBadge';

interface LocationState {
  cartWarning?: boolean;
}

const ORDER_STEPS: OrderBooking['status'][] = [
  'PENDING',
  'DEPOSITED',
  'DOCS_PROCESSING',
  'READY_FOR_HANDOVER',
  'COMPLETED',
];

const localDateInputValue = (value: Date | string) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.valueOf())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

export const OrderDetailPage = () => {
  const { orderId = '' } = useParams();
  const { language, currentUser } = useApp();
  const en = language === 'en';
  const service = useCustomerServices();
  const location = useLocation();
  const navigate = useNavigate();
  const [appointmentDay, setAppointmentDay] = useState('');
  const [appointmentSlot, setAppointmentSlot] = useState('09:00');
  const [appointmentError, setAppointmentError] = useState('');
  const [appointmentPending, setAppointmentPending] = useState(false);
  const [paymentNotice, setPaymentNotice] = useState('');
  const [paymentActionBusy, setPaymentActionBusy] = useState(false);
  const [refundReason, setRefundReason] = useState('');
  const [refundMessage, setRefundMessage] = useState('');
  const [refundBusy, setRefundBusy] = useState(false);

  const resource = useAsyncResource<OrderBooking | null>(
    () => service.orders.byId(orderId),
    [service, orderId]
  );
  const order = resource.data;

  useEffect(() => {
    const paymentResult = new URLSearchParams(location.search).get('payment');
    if (paymentResult === 'cancelled') {
      void service.orders.cancelPendingPayment(orderId).then(() => {
        setPaymentNotice(en ? 'The pending reservation was cancelled and its temporary hold released.' : 'Đơn chưa thanh toán đã được hủy và xe được nhả khỏi giữ tạm.');
      }).catch(() => {
        setPaymentNotice(en ? 'Payment may already be completing. Refresh the server order status before trying again.' : 'Thanh toán có thể đang hoàn tất. Hãy tải lại trạng thái đơn từ máy chủ trước khi thử lại.');
      }).finally(() => {
        resource.retry();
        navigate(location.pathname, { replace: true });
      });
    } else if (paymentResult === 'return') {
      resource.retry();
      setPaymentNotice(en ? 'Payment return received. The order status below comes from the server; refresh if the webhook is still processing.' : 'Đã quay lại từ trang thanh toán. Trạng thái bên dưới do máy chủ xác nhận; hãy tải lại nếu webhook đang xử lý.');
      navigate(location.pathname, { replace: true });
    }
  }, [location.search, orderId, service, en, navigate, location.pathname]);

  const modelResource = useAsyncResource<MotorbikeModel | null>(
    () => (order?.vehicleModelId ? service.catalog.byId(order.vehicleModelId) : Promise.resolve(null)),
    [service, order?.vehicleModelId]
  );

  if (resource.status === 'loading') {
    return (
      <p className="p-12 text-center text-slate-600 dark:text-slate-400">
        {en ? 'Loading order…' : 'Đang tải đơn…'}
      </p>
    );
  }

  if (resource.status === 'error') {
    return (
      <div className="p-12 text-center text-slate-900 dark:text-slate-100">
        <h1 className="font-bold">
          {en ? 'Could not load this order' : 'Chưa tải được đơn hàng'}
        </h1>
        <button
          type="button"
          onClick={resource.retry}
          className="mt-3 font-semibold text-brand-700 underline dark:text-brand-300"
        >
          {en ? 'Try again' : 'Thử lại'}
        </button>
      </div>
    );
  }

  if (!order || (currentUser && order.userId !== currentUser.id)) {
    return (
      <div className="p-12 text-center text-slate-900 dark:text-slate-100">
        <h1 className="font-bold">
          {en ? 'Order not found' : 'Không tìm thấy đơn hàng'}
        </h1>
        <Link to="/orders" className="mt-3 inline-block font-semibold text-brand-700 underline dark:text-brand-300">
          {en ? 'Back to orders' : 'Về đơn hàng'}
        </Link>
      </div>
    );
  }

  const vehicleName = en
    ? modelResource.data?.nameEn ?? order.vehicleModelName
    : order.vehicleModelName;

  const locationState = location.state as LocationState | null;
  const hasCartWarning = Boolean(locationState?.cartWarning);
  const balanceSettled = ['DOCS_PROCESSING', 'READY_FOR_HANDOVER', 'COMPLETED'].includes(order.status);
  const currentStepIndex = ORDER_STEPS.indexOf(order.status);

  const scheduleAppointment = async () => {
    if (!appointmentDay) { setAppointmentError(en ? 'Choose an appointment date.' : 'Vui lòng chọn ngày hẹn.'); return; }
    setAppointmentPending(true);
    setAppointmentError('');
    try {
      const startsAt = new Date(`${appointmentDay}T${appointmentSlot}:00`);
      await service.orders.scheduleAppointment(order.id, startsAt.toISOString());
      resource.retry();
    } catch {
      setAppointmentError(en ? 'That time is outside the current vehicle hold. Choose another slot before the hold expires.' : 'Khung giờ nằm ngoài thời hạn giữ xe. Hãy chọn giờ khác trước khi hết hạn giữ.');
    } finally { setAppointmentPending(false); }
  };

  const deliveryMethodLabel =
    order.deliveryMethod === 'HOME'
      ? en
        ? 'Home delivery'
        : 'Giao tận nhà'
      : en
        ? 'Showroom pickup'
        : 'Nhận tại showroom';

  const statusTone =
    order.status === 'CANCELLED'
      ? 'danger'
      : order.status === 'COMPLETED'
        ? 'success'
        : order.status === 'PENDING'
          ? 'warning'
          : 'info';

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 pb-28 text-slate-900 dark:text-slate-100 sm:px-6">
      <Link
        to="/orders"
        className="mb-4 inline-flex min-h-10 items-center gap-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {en ? 'All orders' : 'Tất cả đơn hàng'}
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-700 dark:text-brand-300">
            {en ? 'Order details' : 'Chi tiết đơn hàng'}
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">{order.orderCode}</h1>
        </div>
        <StatusBadge tone={statusTone}>
          {formatOrderStatus(order.status, language)}
        </StatusBadge>
      </div>

      {/* 5-step Order Timeline Stepper */}
      {order.status === 'CANCELLED' ? (
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
          <StatusBadge tone="danger">{formatOrderStatus('CANCELLED', language)}</StatusBadge>
          <span>
            {en ? 'This reservation has been cancelled and the vehicle hold was released.' : 'Đơn hàng này đã bị hủy và xe đã được giải phóng khỏi giữ chỗ.'}
          </span>
        </div>
      ) : (
        <section
          aria-label={en ? 'Order progress' : 'Tiến trình đơn hàng'}
          className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {ORDER_STEPS.map((step, index) => {
              const completed = currentStepIndex > index || (currentStepIndex === index && step === 'COMPLETED');
              const current = currentStepIndex === index && step !== 'COMPLETED';
              return (
                <li
                  key={step}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    completed
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                      : current
                        ? 'border-brand-300 bg-brand-50 text-brand-800 dark:border-brand-700 dark:bg-brand-950/60 dark:text-brand-200'
                        : 'border-slate-100 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-500'
                  }`}
                >
                  <span
                    className={`grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-bold ${
                      completed
                        ? 'bg-emerald-600 text-white'
                        : current
                          ? 'bg-brand-700 text-white'
                          : 'bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400'
                    }`}
                  >
                    {completed ? <Check className="size-3" aria-hidden="true" /> : index + 1}
                  </span>
                  <span className="truncate">{formatOrderStatus(step, language)}</span>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {paymentNotice && (
        <div
          role="status"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-3.5 text-sm text-brand-900 dark:border-brand-800 dark:bg-brand-950/50 dark:text-brand-200"
        >
          <span>{paymentNotice}</span>
          <button type="button" onClick={resource.retry} className="font-semibold underline">
            {en ? 'Refresh status' : 'Tải lại trạng thái'}
          </button>
        </div>
      )}

      {hasCartWarning && (
        <p
          role="status"
          className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200"
        >
          {en
            ? 'Your reservation is confirmed, but the cart could not be refreshed. You can remove the reserved bike from the cart.'
            : 'Đơn đã được tạo, nhưng chưa thể cập nhật giỏ. Bạn có thể xóa xe vừa đặt khỏi giỏ.'}
        </p>
      )}

      {/* 2-Column Body */}
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-12">
        {/* Left: Vehicle & Payment Summary */}
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <div className="flex gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
            <ImageWithFallback
              src={order.vehicleImage ?? ''}
              alt={vehicleName}
              className="size-24 shrink-0 rounded-xl bg-slate-100 dark:bg-slate-800"
            />
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{vehicleName}</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {formatVehicleColor(order.color, language)} · {formatOrderStatus(order.status, language)}
              </p>
              <p className="mt-2 text-lg font-bold text-brand-700 dark:text-brand-300">
                {formatVnd(order.totalPrice, language)}
              </p>
            </div>
          </div>

          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <dt className="text-xs text-slate-500 dark:text-slate-400">{en ? 'Registration' : 'Đăng ký'}</dt>
              <dd className="mt-1 font-semibold">{formatProvince(order.province, language)}</dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <dt className="text-xs text-slate-500 dark:text-slate-400">{en ? 'Delivery' : 'Nhận xe'}</dt>
              <dd className="mt-1 font-semibold">{deliveryMethodLabel}</dd>
            </div>
            {order.status !== 'CANCELLED' && (
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                <dt className="text-xs text-slate-500 dark:text-slate-400">
                  {order.status === 'PENDING' ? (en ? 'Deposit due' : 'Tiền cọc cần thanh toán') : (en ? 'Deposit paid' : 'Đã thanh toán cọc')}
                </dt>
                <dd className="mt-1 font-semibold text-brand-700 dark:text-brand-300">
                  {formatVnd(order.depositAmount, language)}
                </dd>
              </div>
            )}
            {order.remainingBalance !== undefined && order.status !== 'CANCELLED' && (
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                <dt className="text-xs text-slate-500 dark:text-slate-400">
                  {balanceSettled ? (en ? 'Dealership balance recorded' : 'Đã ghi nhận số dư tại đại lý') : (en ? 'Remaining balance at dealership' : 'Số tiền còn lại tại đại lý')}
                </dt>
                <dd className="mt-1 font-semibold">
                  {formatVnd(balanceSettled ? 0 : order.remainingBalance, language)}
                </dd>
              </div>
            )}
            {order.vinNumber && (
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                <dt className="text-xs text-slate-500 dark:text-slate-400">VIN</dt>
                <dd className="mt-1 font-mono text-xs font-semibold">{order.vinNumber}</dd>
              </div>
            )}
            {order.holdExpiresAt && order.status === 'DEPOSITED' && (
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                <dt className="text-xs text-slate-500 dark:text-slate-400">{en ? 'Vehicle held until' : 'Giữ xe đến'}</dt>
                <dd className="mt-1 font-semibold">{formatDateTime(order.holdExpiresAt, language)}</dd>
              </div>
            )}
            {order.appointmentDate && (
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60 sm:col-span-2">
                <dt className="text-xs text-slate-500 dark:text-slate-400">{en ? 'Appointment' : 'Lịch hẹn'}</dt>
                <dd className="mt-1 font-semibold">{formatDateTime(order.appointmentDate, language)}</dd>
              </div>
            )}
          </dl>
        </article>

        {/* Right: Contextual Actions */}
        <div className="space-y-4 lg:col-span-5">
          {order.status === 'PENDING' && (
            <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
              <p>{en ? 'Your VIN is temporarily held while deposit checkout is pending.' : 'Số khung VIN đang được giữ tạm trong khi chờ thanh toán tiền cọc.'}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={paymentActionBusy}
                  onClick={async () => {
                    setPaymentActionBusy(true);
                    setPaymentNotice('');
                    try {
                      const res = await service.orders.resumePayment(order.id);
                      if (res.paymentUrl) window.location.assign(res.paymentUrl);
                      else setPaymentNotice(en ? 'Payment session is not available. Refresh and try again.' : 'Chưa tạo được phiên thanh toán. Vui lòng tải lại và thử lại.');
                    } catch {
                      setPaymentNotice(en ? 'Could not resume deposit payment. Your hold may have expired.' : 'Không thể tiếp tục thanh toán cọc. Phiên giữ xe có thể đã hết hạn.');
                      resource.retry();
                    } finally {
                      setPaymentActionBusy(false);
                    }
                  }}
                  className="h-10 rounded-xl bg-brand-700 px-4 text-xs font-semibold text-white transition hover:bg-brand-800 disabled:opacity-50"
                >
                  {en ? 'Continue deposit payment' : 'Tiếp tục thanh toán cọc'}
                </button>
                <button
                  type="button"
                  disabled={paymentActionBusy}
                  onClick={async () => {
                    setPaymentActionBusy(true);
                    setPaymentNotice('');
                    try {
                      await service.orders.cancelPendingPayment(order.id);
                      setPaymentNotice(en ? 'The pending reservation was cancelled and the VIN has been released.' : 'Đã hủy đơn chờ thanh toán và nhả xe về kho.');
                      resource.retry();
                    } catch {
                      setPaymentNotice(en ? 'Could not cancel right now. Refresh order status.' : 'Chưa thể hủy lúc này. Vui lòng tải lại trạng thái đơn.');
                    } finally {
                      setPaymentActionBusy(false);
                    }
                  }}
                  className="h-10 rounded-xl border border-amber-800 px-4 text-xs font-semibold text-amber-950 transition hover:bg-amber-100 disabled:opacity-50 dark:border-amber-500 dark:text-amber-200 dark:hover:bg-amber-900/40"
                >
                  {en ? 'Cancel reservation' : 'Hủy giữ xe'}
                </button>
              </div>
            </section>
          )}

          {order.status === 'DEPOSITED' && (
            <p className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-200">
              {en
                ? 'Deposit confirmed. Complete your appointment and pay the remaining balance at the dealership.'
                : 'Đã xác nhận tiền cọc. Hẹn gặp đại lý và thanh toán số tiền còn lại trực tiếp tại đại lý.'}
            </p>
          )}

          {order.status === 'DEPOSITED' && !order.appointmentDate && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-bold">{en ? 'Choose appointment date and time' : 'Chọn ngày và khung giờ gặp'}</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {en ? 'Choose a showroom appointment slot within your active vehicle hold.' : 'Chọn lịch hẹn tại showroom trong thời hạn giữ xe hiện tại.'}
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-medium">
                  {en ? 'Date' : 'Ngày'}
                  <input
                    type="date"
                    min={localDateInputValue(new Date())}
                    max={order.holdExpiresAt ? localDateInputValue(order.holdExpiresAt) : undefined}
                    value={appointmentDay}
                    onChange={(event) => setAppointmentDay(event.target.value)}
                    className="mt-1 block h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </label>
                <label className="text-sm font-medium">
                  {en ? 'Time slot' : 'Khung giờ'}
                  <select
                    value={appointmentSlot}
                    onChange={(event) => setAppointmentSlot(event.target.value)}
                    className="mt-1 block h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    {['09:00', '10:30', '13:30', '15:00', '16:30'].map((slot) => (
                      <option key={slot} value={slot}>{slot}</option>
                    ))}
                  </select>
                </label>
              </div>
              {appointmentError && (
                <p role="alert" className="mt-2 text-sm text-rose-700 dark:text-rose-400">{appointmentError}</p>
              )}
              <button
                type="button"
                onClick={() => void scheduleAppointment()}
                disabled={appointmentPending}
                className="mt-4 h-11 w-full rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white transition hover:bg-brand-800 disabled:opacity-50"
              >
                {appointmentPending ? (en ? 'Saving…' : 'Đang lưu…') : (en ? 'Confirm appointment' : 'Xác nhận lịch hẹn')}
              </button>
            </section>
          )}

          {order.status === 'DEPOSITED' && (
            <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-900/50 dark:bg-amber-950/30">
              <h2 className="font-bold text-amber-950 dark:text-amber-200">
                {en ? 'Deposit refund request' : 'Yêu cầu hoàn tiền cọc'}
              </h2>
              {order.refundRequest && ['PENDING', 'PROCESSING'].includes(order.refundRequest.status) ? (
                <div className="mt-2 space-y-1 text-sm text-amber-950 dark:text-amber-200">
                  <p className="font-semibold">
                    {en
                      ? `Current status: ${order.refundRequest.status}`
                      : `Trạng thái hiện tại: ${order.refundRequest.status === 'PENDING' ? 'Đang chờ quản trị viên duyệt' : 'Đang xử lý hoàn tiền Stripe'}`}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{order.refundRequest.reason}</p>
                </div>
              ) : (
                <>
                  {order.refundRequest && (
                    <p className="mt-1 text-xs text-amber-900 dark:text-amber-300">
                      {en
                        ? `Previous request (${order.refundRequest.status}): ${order.refundRequest.failureReason || order.refundRequest.reason}`
                        : `Yêu cầu trước (${order.refundRequest.status}): ${order.refundRequest.failureReason || order.refundRequest.reason}`}
                    </p>
                  )}
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    {en
                      ? 'An Admin reviews this request. The order is cancelled only after Stripe confirms the refund.'
                      : 'Quản trị viên sẽ xem xét. Đơn chỉ bị hủy khi Stripe xác nhận hoàn tiền.'}
                  </p>
                  <form
                    className="mt-3 space-y-2"
                    onSubmit={async (event) => {
                      event.preventDefault();
                      setRefundBusy(true);
                      setRefundMessage('');
                      try {
                        await api(`/customer/orders/${order.id}/refund-requests`, {
                          method: 'POST',
                          body: JSON.stringify({ reason: refundReason }),
                        });
                        setRefundMessage(en ? 'Refund request submitted for Admin review.' : 'Đã gửi yêu cầu hoàn cọc để quản trị viên xem xét.');
                        setRefundReason('');
                        resource.retry();
                      } catch (cause) {
                        setRefundMessage(cause instanceof Error ? cause.message : (en ? 'Could not submit the request.' : 'Chưa thể gửi yêu cầu.'));
                      } finally {
                        setRefundBusy(false);
                      }
                    }}
                  >
                    <label className="block text-sm font-medium">
                      {en ? 'Reason' : 'Lý do'}
                      <textarea
                        required
                        minLength={8}
                        maxLength={1000}
                        value={refundReason}
                        onChange={(event) => setRefundReason(event.target.value)}
                        className="mt-1 w-full rounded-xl border border-amber-200 bg-white p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                      />
                    </label>
                    <button
                      disabled={refundBusy}
                      className="rounded-xl border border-amber-800 px-4 py-2 text-sm font-semibold text-amber-950 transition hover:bg-amber-100 disabled:opacity-50 dark:border-amber-500 dark:text-amber-200 dark:hover:bg-amber-900/40"
                    >
                      {refundBusy ? (en ? 'Submitting…' : 'Đang gửi…') : (en ? 'Submit refund request' : 'Gửi yêu cầu hoàn cọc')}
                    </button>
                  </form>
                </>
              )}
              {refundMessage && <p role="status" className="mt-2 text-sm">{refundMessage}</p>}
            </section>
          )}

          {order.status === 'COMPLETED' && !order.reviewSubmitted && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 text-lg font-bold">
                {en ? 'Share your experience' : 'Chia sẻ trải nghiệm'}
              </h2>
              <ReviewForm
                modelName={vehicleName}
                userName={currentUser?.name ?? order.userName}
                language={language}
                onSubmit={async (review) => {
                  await service.reviews.submit(
                    { ...review, modelId: order.vehicleModelId },
                    order.id
                  );
                  resource.retry();
                }}
              />
            </section>
          )}

          {order.reviewSubmitted && (
            <p className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
              {en
                ? 'Thank you! Your review has been submitted.'
                : 'Cảm ơn bạn! Đánh giá của bạn đã được ghi nhận.'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
