import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { useEffect, useState } from 'react';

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

interface LocationState {
  cartWarning?: boolean;
}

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
      <p className="p-12 text-center">
        {en ? 'Loading order…' : 'Đang tải đơn…'}
      </p>
    );
  }

  if (resource.status === 'error') {
    return (
      <main className="p-12 text-center">
        <h1 className="font-bold">
          {en ? 'Could not load this order' : 'Chưa tải được đơn hàng'}
        </h1>
        <button
          onClick={resource.retry}
          className="mt-3 text-blue-700 underline"
        >
          {en ? 'Try again' : 'Thử lại'}
        </button>
      </main>
    );
  }

  if (!order || (currentUser && order.userId !== currentUser.id)) {
    return (
      <main className="p-12 text-center">
        <h1 className="font-bold">
          {en ? 'Order not found' : 'Không tìm thấy đơn hàng'}
        </h1>
        <Link to="/orders" className="mt-3 inline-block text-blue-700">
          {en ? 'Back to orders' : 'Về đơn hàng'}
        </Link>
      </main>
    );
  }

  const vehicleName = en
    ? modelResource.data?.nameEn ?? order.vehicleModelName
    : order.vehicleModelName;

  const locationState = location.state as LocationState | null;
  const hasCartWarning = Boolean(locationState?.cartWarning);
  const balanceSettled = ['DOCS_PROCESSING', 'READY_FOR_HANDOVER', 'COMPLETED'].includes(order.status);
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

  return (
    <main className="mx-auto max-w-3xl px-4 py-6 pb-28">
      <p className="text-xs font-bold uppercase tracking-widest text-blue-700">
        {en ? 'Order details' : 'Chi tiết đơn hàng'}
      </p>
      <h1 className="mt-2 text-3xl font-bold">{order.orderCode}</h1>
      {paymentNotice && <div role="status" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-blue-50 p-3 text-sm text-blue-900"><span>{paymentNotice}</span><button type="button" onClick={resource.retry} className="font-semibold underline">{en ? 'Refresh status' : 'Tải lại trạng thái'}</button></div>}

      {hasCartWarning && (
        <p
          role="status"
          className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900"
        >
          {en
            ? 'Your reservation is confirmed, but the cart could not be refreshed. You can remove the reserved bike from the cart.'
            : 'Đơn đã được tạo, nhưng chưa thể cập nhật giỏ. Bạn có thể xóa xe vừa đặt khỏi giỏ.'}
        </p>
      )}

      <article className="mt-5 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex gap-4">
          <img
            src={order.vehicleImage}
            alt=""
            className="size-24 rounded-xl object-cover"
          />
          <div>
            <h2 className="font-bold">{vehicleName}</h2>
            <p className="mt-1 text-sm text-slate-500">
              {formatVehicleColor(order.color, language)} ·{' '}
              {formatOrderStatus(order.status, language)}
            </p>
            <p className="mt-2 font-semibold text-blue-800">
              {formatVnd(order.totalPrice, language)}
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-2 border-t pt-4 text-sm">
          <p>
            {en ? 'Registration' : 'Đăng ký'}: {formatProvince(order.province, language)}
          </p>
          <p>
            {en ? 'Delivery' : 'Nhận xe'}: {deliveryMethodLabel}
          </p>
          {order.status !== 'CANCELLED' && <p>
            {order.status === 'PENDING' ? (en ? 'Deposit due' : 'Tiền cọc cần thanh toán') : (en ? 'Deposit paid' : 'Đã thanh toán cọc')}:{' '}
            {formatVnd(order.depositAmount, language)}
          </p>}
          {order.remainingBalance !== undefined && order.status !== 'CANCELLED' && <p>{balanceSettled ? (en ? 'Dealership balance recorded' : 'Đã ghi nhận số dư tại đại lý') : (en ? 'Remaining balance at dealership' : 'Số tiền còn lại tại đại lý')}: {formatVnd(balanceSettled ? 0 : order.remainingBalance, language)}</p>}
          {order.appointmentDate && <p>{en ? 'Appointment' : 'Lịch hẹn'}: {formatDateTime(order.appointmentDate, language)}</p>}
          {order.holdExpiresAt && order.status === 'DEPOSITED' && <p>{en ? 'Vehicle held until' : 'Giữ xe đến'}: {formatDateTime(order.holdExpiresAt, language)}</p>}
          {order.vinNumber && <p>VIN: {order.vinNumber}</p>}
        </div>
      </article>

      {order.status === 'DEPOSITED' && !order.appointmentDate && <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="font-bold">{en ? 'Choose appointment date and time' : 'Chọn ngày và khung giờ gặp'}</h2>
        <p className="mt-1 text-sm text-slate-500">{en ? 'Choose a showroom appointment slot within your active vehicle hold.' : 'Chọn lịch hẹn tại showroom trong thời hạn giữ xe hiện tại.'}</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-sm">{en ? 'Date' : 'Ngày'}<input type="date" min={localDateInputValue(new Date())} max={order.holdExpiresAt ? localDateInputValue(order.holdExpiresAt) : undefined} value={appointmentDay} onChange={(event) => setAppointmentDay(event.target.value)} className="mt-1 block h-11 w-full rounded-lg border px-3" /></label>
          <label className="text-sm">{en ? 'Time slot' : 'Khung giờ'}<select value={appointmentSlot} onChange={(event) => setAppointmentSlot(event.target.value)} className="mt-1 block h-11 w-full rounded-lg border px-3">{['09:00','10:30','13:30','15:00','16:30'].map((slot) => <option key={slot} value={slot}>{slot}</option>)}</select></label>
        </div>
        {appointmentError && <p role="alert" className="mt-2 text-sm text-rose-700">{appointmentError}</p>}
        <button type="button" onClick={() => void scheduleAppointment()} disabled={appointmentPending} className="mt-3 h-11 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white disabled:opacity-50">{appointmentPending ? (en ? 'Saving…' : 'Đang lưu…') : (en ? 'Confirm appointment' : 'Xác nhận lịch hẹn')}</button>
      </section>}
      {order.status === 'PENDING' && (
        <section className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <p>{en ? 'Your VIN is temporarily held while deposit checkout is pending.' : 'Số khung VIN đang được giữ tạm trong khi chờ thanh toán tiền cọc.'}</p>
          <div className="mt-3 flex flex-wrap gap-2">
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
              className="h-10 rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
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
              className="h-10 rounded-lg border border-amber-800 px-4 text-xs font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-50"
            >
              {en ? 'Cancel reservation' : 'Hủy giữ xe'}
            </button>
          </div>
        </section>
      )}
      {order.status === 'DEPOSITED' && <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{en ? 'Deposit confirmed. Complete your appointment and pay the remaining balance at the dealership.' : 'Đã xác nhận tiền cọc. Hẹn gặp đại lý và thanh toán số tiền còn lại trực tiếp tại đại lý.'}</p>}

      {order.status === 'DEPOSITED' && (
        <section className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <h2 className="font-bold">{en ? 'Deposit refund request' : 'Yêu cầu hoàn tiền cọc'}</h2>
          {order.refundRequest && ['PENDING', 'PROCESSING'].includes(order.refundRequest.status) ? (
            <div className="mt-2 space-y-1 text-sm text-amber-950">
              <p className="font-semibold">
                {en ? `Current status: ${order.refundRequest.status}` : `Trạng thái hiện tại: ${order.refundRequest.status === 'PENDING' ? 'Đang chờ quản trị viên duyệt' : 'Đang xử lý hoàn tiền Stripe'}`}
              </p>
              <p className="text-xs text-slate-600">{order.refundRequest.reason}</p>
            </div>
          ) : (
            <>
              {order.refundRequest && (
                <p className="mt-1 text-xs text-amber-900">
                  {en
                    ? `Previous request (${order.refundRequest.status}): ${order.refundRequest.failureReason || order.refundRequest.reason}`
                    : `Yêu cầu trước (${order.refundRequest.status}): ${order.refundRequest.failureReason || order.refundRequest.reason}`}
                </p>
              )}
              <p className="mt-1 text-sm text-slate-600">{en ? 'An Admin reviews this request. The order is cancelled only after Stripe confirms the refund.' : 'Quản trị viên sẽ xem xét. Đơn chỉ bị hủy khi Stripe xác nhận hoàn tiền.'}</p>
              <form className="mt-3 space-y-2" onSubmit={async (event) => { event.preventDefault(); setRefundBusy(true); setRefundMessage(''); try { await api(`/customer/orders/${order.id}/refund-requests`, { method: 'POST', body: JSON.stringify({ reason: refundReason }) }); setRefundMessage(en ? 'Refund request submitted for Admin review.' : 'Đã gửi yêu cầu hoàn cọc để quản trị viên xem xét.'); setRefundReason(''); resource.retry(); } catch (cause) { setRefundMessage(cause instanceof Error ? cause.message : (en ? 'Could not submit the request.' : 'Chưa thể gửi yêu cầu.')); } finally { setRefundBusy(false); } }}>
                <label className="block text-sm">{en ? 'Reason' : 'Lý do'}<textarea required minLength={8} maxLength={1000} value={refundReason} onChange={(event) => setRefundReason(event.target.value)} className="mt-1 w-full rounded-xl border p-3"/></label>
                <button disabled={refundBusy} className="rounded-lg border border-amber-800 px-4 py-2 text-sm font-semibold text-amber-950 disabled:opacity-50">{refundBusy ? (en ? 'Submitting…' : 'Đang gửi…') : (en ? 'Submit refund request' : 'Gửi yêu cầu hoàn cọc')}</button>
              </form>
            </>
          )}
          {refundMessage && <p role="status" className="mt-2 text-sm">{refundMessage}</p>}
        </section>
      )}

      {order.status === 'COMPLETED' && !order.reviewSubmitted && (
        <section className="mt-6">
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
        <p className="mt-5 text-sm text-emerald-700">
          {en
            ? 'Thank you! Your review has been submitted.'
            : 'Cảm ơn bạn! Đánh giá của bạn đã được ghi nhận.'}
        </p>
      )}

      <Link
        to="/orders"
        className="mt-4 inline-block text-sm font-semibold text-blue-700"
      >
        {en ? 'All orders' : 'Tất cả đơn hàng'}
      </Link>
    </main>
  );
};
