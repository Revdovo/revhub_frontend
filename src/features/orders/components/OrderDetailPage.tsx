import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { useEffect, useRef, useState } from 'react';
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
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';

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

const ALL_APPOINTMENT_SLOTS = ['09:00', '10:30', '13:30', '15:00', '16:30'];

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
  const [rescheduling, setRescheduling] = useState(false);
  const [paymentNotice, setPaymentNotice] = useState('');
  const [paymentActionBusy, setPaymentActionBusy] = useState(false);
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const autoVerifiedOrderRef = useRef<string | null>(null);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [refundReason, setRefundReason] = useState('');
  const [refundMessage, setRefundMessage] = useState('');
  const [refundError, setRefundError] = useState('');
  const [refundBusy, setRefundBusy] = useState(false);

  const resource = useAsyncResource<OrderBooking | null>(
    () => service.orders.byId(orderId),
    [service, orderId]
  );
  const order = resource.data;
  const hasActiveRefund = Boolean(
    order?.refundRequest && ['PENDING', 'PROCESSING'].includes(order.refundRequest.status)
  );

  const todayStr = localDateInputValue(new Date());
  const holdExpiryDateStr = order?.holdExpiresAt ? localDateInputValue(order.holdExpiresAt) : '';
  const holdExpiryMs = order?.holdExpiresAt ? Date.parse(order.holdExpiresAt) : NaN;
  const validSlots = ALL_APPOINTMENT_SLOTS.filter((slot) => {
    if (!appointmentDay) return true;
    const slotMs = new Date(`${appointmentDay}T${slot}:00`).getTime();
    if (appointmentDay === todayStr && slotMs <= Date.now() + 5 * 60_000) return false;
    if (holdExpiryDateStr && appointmentDay === holdExpiryDateStr && Number.isFinite(holdExpiryMs) && slotMs > holdExpiryMs) return false;
    return true;
  });

  useEffect(() => {
    if (validSlots.length > 0 && !validSlots.includes(appointmentSlot)) {
      setAppointmentSlot(validSlots[0]);
    }
  }, [appointmentDay, appointmentSlot, validSlots]);

  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const paymentResult = searchParams.get('payment');
    if (paymentResult === 'cancelled') {
      void service.orders.cancelPendingPayment(orderId).then(() => {
        setPaymentNotice(en ? 'The pending reservation was cancelled and its temporary hold released.' : 'Đơn chưa thanh toán đã được hủy và xe được nhả khỏi giữ tạm.');
      }).catch(() => {
        setPaymentNotice(en ? 'Payment may already be completing. Refresh the server order status before trying again.' : 'Thanh toán có thể đang hoàn tất. Hãy tải lại trạng thái đơn từ máy chủ trước khi thử lại.');
      }).finally(() => {
        autoVerifiedOrderRef.current = orderId;
        resource.retry();
        navigate(location.pathname, { replace: true });
      });
    } else if (paymentResult === 'return') {
      const sessionId = searchParams.get('session_id') ?? undefined;
      let cancelled = false;
      setVerifyingPayment(true);
      void service.payments
        .verifyCheckoutSession(orderId, sessionId)
        .then((res) => {
          if (cancelled) return;
          if (res.settled) {
            setPaymentNotice(
              en
                ? 'Deposit payment confirmed! Your order is now ready for appointment scheduling.'
                : 'Thanh toán cọc thành công! Đơn hàng đã chuyển sang bước Đã xác nhận cọc.',
            );
          } else {
            setPaymentNotice(
              en
                ? 'Payment confirmation is still pending from Stripe. Click "Verify payment" if you already completed checkout.'
                : 'Cổng thanh toán chưa xác nhận giao dịch. Hãy bấm "Kiểm tra thanh toán" nếu bạn vừa thanh toán xong.',
            );
          }
        })
        .catch((cause) => {
          if (cancelled) return;
          const msg = cause instanceof Error ? cause.message : '';
          if (/expired|hold/i.test(msg)) {
            setPaymentNotice(
              en
                ? 'Your temporary vehicle hold has expired. Refresh the status or reserve another unit.'
                : 'Phiên giữ xe tạm thời đã hết hạn. Vui lòng tải lại trạng thái hoặc đặt xe khác.',
            );
          } else {
            setPaymentNotice(
              en
                ? 'Could not verify deposit payment yet. Click "Verify payment" to try again.'
                : 'Chưa thể đối soát thanh toán cọc lúc này. Hãy bấm "Kiểm tra thanh toán" để thử lại.',
            );
          }
        })
        .finally(() => {
          if (cancelled) return;
          setVerifyingPayment(false);
          autoVerifiedOrderRef.current = orderId;
          resource.retry();
          navigate(location.pathname, { replace: true });
        });

      return () => {
        cancelled = true;
      };
    }
  }, [location.search, orderId, service, en, navigate, location.pathname]);

  useEffect(() => {
    if (!order || order.status !== 'PENDING') return;
    if (new URLSearchParams(location.search).get('payment')) return;
    if (autoVerifiedOrderRef.current === order.id) return;
    autoVerifiedOrderRef.current = order.id;

    let cancelled = false;
    setVerifyingPayment(true);
    void service.payments
      .verifyCheckoutSession(order.id)
      .then((res) => {
        if (cancelled) return;
        if (res.settled) {
          setPaymentNotice(
            en
              ? 'Deposit payment confirmed! Your order is now ready for appointment scheduling.'
              : 'Thanh toán cọc thành công! Đơn hàng đã chuyển sang bước Đã xác nhận cọc.',
          );
          resource.retry();
        }
      })
      .catch(() => {
        // Ignore silent background verification failures when payment has not occurred.
      })
      .finally(() => {
        if (!cancelled) setVerifyingPayment(false);
      });

    return () => {
      cancelled = true;
    };
  }, [order?.id, order?.status, location.search, service, en]);

  const handleVerifyPayment = async () => {
    if (!order) return;
    setPaymentActionBusy(true);
    setPaymentNotice('');
    try {
      const res = await service.payments.verifyCheckoutSession(order.id);
      if (res.settled) {
        setPaymentNotice(
          en
            ? 'Deposit payment confirmed! Your order is now ready for appointment scheduling.'
            : 'Thanh toán cọc thành công! Đơn hàng đã chuyển sang bước Đã xác nhận cọc.',
        );
      } else {
        setPaymentNotice(
          en
            ? 'Deposit payment has not been completed on Stripe yet. Click "Continue deposit payment" to pay.'
            : 'Cổng thanh toán chưa ghi nhận giao dịch thành công. Bạn có thể bấm "Tiếp tục thanh toán cọc".',
        );
      }
      resource.retry();
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : '';
      setPaymentNotice(
        /expired|hold/i.test(msg)
          ? (en ? 'Your temporary vehicle hold has expired. Refresh the order status.' : 'Phiên giữ xe tạm thời đã hết hạn. Vui lòng tải lại trạng thái đơn.')
          : (en ? 'Could not verify payment right now. Try again shortly.' : 'Chưa thể đối soát thanh toán lúc này. Vui lòng thử lại sau.'),
      );
      resource.retry();
    } finally {
      setPaymentActionBusy(false);
    }
  };

  const modelResource = useAsyncResource<MotorbikeModel | null>(
    () => (order?.vehicleModelId ? service.catalog.byId(order.vehicleModelId) : Promise.resolve(null)),
    [service, order?.vehicleModelId]
  );

  if (resource.status === 'loading' && !order) {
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
    if (!validSlots.includes(appointmentSlot)) {
      setAppointmentError(en ? 'Selected time slot is no longer available today. Choose another slot.' : 'Khung giờ vừa chọn đã qua trong ngày hôm nay. Vui lòng chọn giờ khác.');
      return;
    }
    setAppointmentPending(true);
    setAppointmentError('');
    try {
      const startsAt = new Date(`${appointmentDay}T${appointmentSlot}:00`);
      await service.orders.scheduleAppointment(order.id, startsAt.toISOString());
      setRescheduling(false);
      resource.retry();
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message.trim() : '';
      setAppointmentError(
        msg || (en ? 'That time is outside the current vehicle hold. Choose another slot before the hold expires.' : 'Khung giờ nằm ngoài thời hạn giữ xe. Hãy chọn giờ khác trước khi hết hạn giữ.')
      );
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
          <button
            type="button"
            disabled={paymentActionBusy || verifyingPayment}
            onClick={() => {
              if (order.status === 'PENDING') {
                void handleVerifyPayment();
              } else {
                resource.retry();
              }
            }}
            className="font-semibold underline disabled:opacity-50"
          >
            {order.status === 'PENDING'
              ? (en ? 'Verify payment' : 'Kiểm tra thanh toán')
              : (en ? 'Refresh status' : 'Tải lại trạng thái')}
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
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60 sm:col-span-2">
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">{en ? 'Appointment' : 'Lịch hẹn'}</dt>
                  <dd className="mt-1 font-semibold">{formatDateTime(order.appointmentDate, language)}</dd>
                </div>
                {order.status === 'DEPOSITED' && !hasActiveRefund && (
                  <button
                    type="button"
                    onClick={() => {
                      setAppointmentDay((prev) => prev || localDateInputValue(order.appointmentDate!));
                      setAppointmentError('');
                      setRescheduling((value) => !value);
                    }}
                    className="rounded-lg border border-brand-200 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50 dark:border-brand-800 dark:text-brand-300 dark:hover:bg-brand-950/50"
                  >
                    {rescheduling ? (en ? 'Close' : 'Đóng') : (en ? 'Reschedule' : 'Đổi lịch hẹn')}
                  </button>
                )}
              </div>
            )}
          </dl>
        </article>

        {/* Right: Contextual Actions */}
        <div className="space-y-4 lg:col-span-5">
          {order.status === 'PENDING' && (
            <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
              <p>
                {verifyingPayment
                  ? (en ? 'Verifying your deposit payment with Stripe…' : 'Đang kiểm tra xác nhận thanh toán cọc từ cổng thanh toán…')
                  : (en ? 'Your VIN is temporarily held while deposit checkout is pending.' : 'Số khung VIN đang được giữ tạm trong khi chờ thanh toán tiền cọc.')}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={paymentActionBusy || verifyingPayment}
                  onClick={async () => {
                    setPaymentActionBusy(true);
                    setPaymentNotice('');
                    try {
                      const res = await service.orders.resumePayment(order.id);
                      if (res.settled) {
                        setPaymentNotice(
                          en
                            ? 'Deposit payment confirmed! Your order is now ready for appointment scheduling.'
                            : 'Thanh toán cọc thành công! Đơn hàng đã chuyển sang bước Đã xác nhận cọc.',
                        );
                        resource.retry();
                      } else if (res.paymentUrl) {
                        window.location.assign(res.paymentUrl);
                      } else {
                        setPaymentNotice(en ? 'Payment session is not available. Refresh and try again.' : 'Chưa tạo được phiên thanh toán. Vui lòng tải lại và thử lại.');
                      }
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
                  disabled={paymentActionBusy || verifyingPayment}
                  onClick={() => void handleVerifyPayment()}
                  className="h-10 rounded-xl border border-amber-800/70 bg-white/70 px-4 text-xs font-semibold text-amber-950 transition hover:bg-white disabled:opacity-50 dark:border-amber-500/70 dark:bg-amber-950/50 dark:text-amber-200 dark:hover:bg-amber-900/50"
                >
                  {verifyingPayment
                    ? (en ? 'Verifying…' : 'Đang kiểm tra…')
                    : (en ? 'Verify payment' : 'Kiểm tra thanh toán')}
                </button>
                <button
                  type="button"
                  disabled={paymentActionBusy || verifyingPayment}
                  onClick={() => setConfirmCancelOpen(true)}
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

          {order.status === 'DEPOSITED' && !hasActiveRefund && (!order.appointmentDate || rescheduling) && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-bold">
                {order.appointmentDate
                  ? (en ? 'Reschedule appointment date and time' : 'Đổi ngày và khung giờ gặp')
                  : (en ? 'Choose appointment date and time' : 'Chọn ngày và khung giờ gặp')}
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {en ? 'Choose a showroom appointment slot within your active vehicle hold.' : 'Chọn lịch hẹn tại showroom trong thời hạn giữ xe hiện tại.'}
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-medium">
                  {en ? 'Date' : 'Ngày'}
                  <input
                    type="date"
                    min={todayStr}
                    max={order.holdExpiresAt ? localDateInputValue(order.holdExpiresAt) : undefined}
                    value={appointmentDay}
                    onChange={(event) => {
                      setAppointmentDay(event.target.value);
                      setAppointmentError('');
                    }}
                    className="mt-1 block h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </label>
                <label className="text-sm font-medium">
                  {en ? 'Time slot' : 'Khung giờ'}
                  <select
                    value={appointmentSlot}
                    disabled={!validSlots.length}
                    onChange={(event) => setAppointmentSlot(event.target.value)}
                    className="mt-1 block h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
                  >
                    {validSlots.map((slot) => (
                      <option key={slot} value={slot}>{slot}</option>
                    ))}
                  </select>
                </label>
              </div>
              {appointmentDay === todayStr && !validSlots.length && (
                <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
                  {en ? 'All slots for today have passed. Please choose tomorrow or a later date.' : 'Các khung giờ hôm nay đã qua. Vui lòng chọn ngày mai hoặc ngày tiếp theo.'}
                </p>
              )}
              {appointmentError && (
                <p role="alert" className="mt-2 text-sm text-rose-700 dark:text-rose-400">{appointmentError}</p>
              )}
              <button
                type="button"
                onClick={() => void scheduleAppointment()}
                disabled={appointmentPending || !appointmentDay || !validSlots.length}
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
                      ? 'An Admin reviews this request. Online Stripe deposits are refunded automatically after approval; showroom counter deposits are settled with staff.'
                      : 'Quản trị viên sẽ xem xét. Khoản cọc Stripe trực tuyến sẽ được hoàn sau khi duyệt; cọc đóng trực tiếp tại quầy vui lòng liên hệ nhân viên showroom.'}
                  </p>
                  <form
                    className="mt-3 space-y-2"
                    onSubmit={async (event) => {
                      event.preventDefault();
                      const cleanReason = refundReason.trim();
                      if (cleanReason.length < 8) {
                        setRefundError(en ? 'Please enter at least 8 characters for the reason.' : 'Vui lòng nhập lý do tối thiểu 8 ký tự.');
                        return;
                      }
                      setRefundBusy(true);
                      setRefundMessage('');
                      setRefundError('');
                      try {
                        await api(`/customer/orders/${order.id}/refund-requests`, {
                          method: 'POST',
                          body: JSON.stringify({ reason: cleanReason }),
                        });
                        setRefundMessage(en ? 'Refund request submitted for Admin review.' : 'Đã gửi yêu cầu hoàn cọc để quản trị viên xem xét.');
                        setRefundReason('');
                        resource.retry();
                      } catch (cause) {
                        setRefundError(cause instanceof Error ? cause.message : (en ? 'Could not submit the request.' : 'Chưa thể gửi yêu cầu.'));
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
                        onChange={(event) => {
                          setRefundReason(event.target.value);
                          setRefundError('');
                        }}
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
              {refundError && <p role="alert" className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{refundError}</p>}
              {refundMessage && <p role="status" className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">{refundMessage}</p>}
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

      <ConfirmDialog
        open={confirmCancelOpen}
        title={en ? 'Cancel pending reservation?' : 'Hủy giữ xe chờ thanh toán?'}
        description={en ? 'This will cancel the pending order and immediately release the held VIN back to stock.' : 'Thao tác này sẽ hủy đơn chờ thanh toán và nhả ngay số khung VIN về kho.'}
        confirmLabel={en ? 'Cancel reservation' : 'Xác nhận hủy giữ xe'}
        cancelLabel={en ? 'Keep reservation' : 'Giữ lại'}
        danger
        busy={paymentActionBusy}
        onConfirm={async () => {
          setPaymentActionBusy(true);
          setPaymentNotice('');
          try {
            await service.orders.cancelPendingPayment(order.id);
            setConfirmCancelOpen(false);
            setPaymentNotice(en ? 'The pending reservation was cancelled and the VIN has been released.' : 'Đã hủy đơn chờ thanh toán và nhả xe về kho.');
            resource.retry();
          } catch {
            setConfirmCancelOpen(false);
            setPaymentNotice(en ? 'Could not cancel right now. Refresh order status.' : 'Chưa thể hủy lúc này. Vui lòng tải lại trạng thái đơn.');
          } finally {
            setPaymentActionBusy(false);
          }
        }}
        onCancel={() => setConfirmCancelOpen(false)}
      />
    </div>
  );
};
