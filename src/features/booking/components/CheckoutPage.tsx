import { FormEvent, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useApp } from '../../../context/AppContext';
import type { MotorbikeModel } from '../../../types';
import type { CartItem, ServiceFailure } from '../../../services/customer/contracts';
import { useCustomerServices } from '../../../services/customer/useCustomerServices';
import { useAsyncResource } from '../../../hooks/useAsyncResource';
import { formatVnd, formatVehicleColor } from '../../../utils/formatters';
import { calculateOnTheRoadPrice } from '../../../utils/calc';

export const CheckoutPage = () => {
  const { modelId = '' } = useParams();
  const { language } = useApp();
  const en = language === 'en';
  const services = useCustomerServices();
  const navigate = useNavigate();

  const product = useAsyncResource<MotorbikeModel | null>(
    () => services.catalog.byId(modelId),
    [services, modelId]
  );
  const checkoutConfig = useAsyncResource<{ depositAmount: number; checkoutHoldMinutes: number }>(
    () => services.catalog.checkoutConfig(),
    [services]
  );
  const cart = useAsyncResource<CartItem[]>(
    () => services.cart.list(),
    [services]
  );

  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pickedVariantId, setPickedVariantId] = useState('');
  const [form, setForm] = useState({
    userName: '',
    userPhone: '',
    userCccd: '',
    province: '',
    deliveryMethod: 'STORE' as const,
    paperworkPackage: 'FULL' as 'SELF' | 'FULL',
  });

  const model = product.data;
  const depositAmount = checkoutConfig.data?.depositAmount ?? 0;
  const holdMinutes = checkoutConfig.data?.checkoutHoldMinutes ?? 30;
  const cartItem = cart.data?.find((item) => item.modelId === modelId);
  const availableVariants = (model?.variants ?? []).filter((variant) => variant.available > 0);
  const effectiveVariantId = pickedVariantId || cartItem?.variantId || availableVariants[0]?.id || '';
  const selectedVariant = availableVariants.find((variant) => variant.id === effectiveVariantId);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    if (!checkoutConfig.data) {
      setError(en ? 'Payment settings could not be loaded. Retry before reserving.' : 'Chưa tải được cấu hình thanh toán. Hãy thử tải lại trước khi đặt xe.');
      return;
    }
    if (!selectedVariant) {
      setError(en ? 'The selected color is no longer available. Return to your cart and choose another one.' : 'Màu đã chọn không còn xe. Hãy quay lại giỏ hàng để chọn màu khác.');
      return;
    }

    if (
      !form.userName.trim() ||
      !form.userPhone.trim() ||
      !form.userCccd.trim() ||
      !form.province.trim()
    ) {
      setError(
        en
          ? 'Complete all required fields.'
          : 'Vui lòng điền đầy đủ thông tin bắt buộc.'
      );
      return;
    }

    setPending(true);
    setError('');
    setFieldErrors({});
    let cartWarning = false;

    try {
      const result = await services.checkout.submit({
        ...form,
        deliveryMethod: 'STORE',
        modelId,
        variantId: selectedVariant.id,
      });
      try {
        await services.cart.remove(modelId);
      } catch {
        cartWarning = true;
      }
      if (result.paymentUrl) window.location.assign(result.paymentUrl);
      else navigate(`/orders/${result.order.id}`, { replace: true, state: { cartWarning } });
    } catch (reason) {
      const failure = reason as Partial<ServiceFailure>;
      if (failure.code === 'VALIDATION' && failure.fieldErrors) {
        setFieldErrors(failure.fieldErrors);
        setError(
          en
            ? 'Check the highlighted fields.'
            : 'Vui lòng kiểm tra các trường được đánh dấu.'
        );
      } else if (failure.code === 'NOT_FOUND') {
        setError(
          en ? 'This product no longer exists.' : 'Sản phẩm này không còn tồn tại.'
        );
      } else if (failure.code === 'UNAVAILABLE') {
        setError(
          en
            ? 'This vehicle is currently unavailable.'
            : 'Xe hiện không còn khả dụng.'
        );
      } else {
        setError(
          en
            ? 'Could not submit your reservation. Please try again.'
            : 'Chưa thể gửi yêu cầu đặt xe. Vui lòng thử lại.'
        );
      }
    } finally {
      setPending(false);
    }
  };

  if (product.status === 'loading') {
    return (
      <p className="p-12 text-center text-slate-600 dark:text-slate-400">
        {en ? 'Loading checkout…' : 'Đang tải đặt hàng…'}
      </p>
    );
  }

  if (product.status === 'error') {
    return (
      <main className="p-12 text-center text-slate-900 dark:text-slate-100">
        <h1 className="font-bold">
          {en ? 'Could not load this product' : 'Chưa tải được thông tin xe'}
        </h1>
        <button
          type="button"
          onClick={product.retry}
          className="mt-3 text-blue-600 underline hover:text-blue-500 dark:text-blue-400 dark:hover:text-blue-300"
        >
          {en ? 'Try again' : 'Thử lại'}
        </button>
      </main>
    );
  }

  if (!model) {
    return (
      <main className="p-12 text-center text-slate-900 dark:text-slate-100">
        <h1 className="font-bold">
          {en ? 'Product unavailable' : 'Không tìm thấy xe'}
        </h1>
        <Link
          to="/catalog"
          className="mt-3 inline-block text-blue-600 underline hover:text-blue-500 dark:text-blue-400 dark:hover:text-blue-300"
        >
          {en ? 'Back to catalog' : 'Về danh mục'}
        </Link>
      </main>
    );
  }

  const estimate = calculateOnTheRoadPrice(
    model.basePrice,
    form.province || 'TP. Hồ Chí Minh',
    form.paperworkPackage
  );

  const renderField = (
    key: 'userName' | 'userPhone' | 'userCccd' | 'province',
    label: string,
    required = true,
    type = 'text'
  ) => (
    <label className="block text-sm font-medium text-slate-800 dark:text-slate-200">
      {label}
      {required && <span className="text-rose-600 dark:text-rose-400"> *</span>}
      <input
        type={type}
        required={required}
        aria-invalid={Boolean(fieldErrors[key])}
        value={form[key]}
        onChange={(event) =>
          setForm((prev) => ({ ...prev, [key]: event.target.value }))
        }
        className={`mt-1.5 h-11 w-full rounded-xl border bg-white px-3 text-slate-900 outline-none transition focus:border-blue-600 focus:ring-1 focus:ring-blue-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-blue-400 dark:focus:ring-blue-400 ${
          fieldErrors[key]
            ? 'border-rose-500 dark:border-rose-400'
            : 'border-slate-300 dark:border-slate-700'
        }`}
      />
      {fieldErrors[key] && (
        <span className="mt-1 block text-xs text-rose-600 dark:text-rose-400">
          {fieldErrors[key]}
        </span>
      )}
    </label>
  );

  return (
    <main className="mx-auto max-w-3xl px-4 py-6 pb-28 text-slate-900 dark:text-slate-100">
      <p className="text-xs font-bold uppercase tracking-widest text-blue-700 dark:text-blue-400">
        {en ? 'Deposit checkout' : 'Thanh toán tiền cọc'}
      </p>
      <h1 className="mt-2 text-3xl font-bold">
        {en ? 'Checkout' : 'Thông tin đặt xe'}
      </h1>
      <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
        {en
        ? `Reserve this exact VIN for ${holdMinutes} minutes, then pay the deposit online. The remaining balance is paid at the dealership.`
        : `Xe đúng VIN và màu đã chọn được giữ trong ${holdMinutes} phút. Thanh toán tiền cọc trực tuyến; phần còn lại trả tại đại lý.`}
      </p>
      {checkoutConfig.status === 'loading' && <p className="mt-2 text-xs text-slate-500">{en ? 'Loading payment settings…' : 'Đang tải cấu hình thanh toán…'}</p>}
      {checkoutConfig.status === 'error' && <button type="button" onClick={checkoutConfig.retry} className="mt-2 text-xs font-semibold text-blue-700 underline">{en ? 'Retry payment settings' : 'Tải lại cấu hình thanh toán'}</button>}

      <form
        onSubmit={submit}
        className="mt-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6"
      >
        {/* Product summary card */}
        <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60">
          <h2 className="font-bold text-slate-900 dark:text-slate-100">
            {en ? model.nameEn ?? model.name : model.name}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {selectedVariant ? formatVehicleColor(selectedVariant.color, language) : en ? 'No available color selected' : 'Chưa chọn màu còn xe'}
          </p>
          {availableVariants.length > 1 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {availableVariants.map((variant) => (
                <button
                  key={variant.id}
                  type="button"
                  onClick={() => setPickedVariantId(variant.id)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${selectedVariant?.id === variant.id ? 'border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950/50 dark:text-blue-200' : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'}`}
                >
                  {formatVehicleColor(variant.color, language)}
                </button>
              ))}
            </div>
          )}
          <p className="mt-2 font-semibold text-blue-700 dark:text-blue-400">
            {formatVnd(model.basePrice, language)}
          </p>
        </div>

        {/* Cost breakdown card */}
        <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">
            {en ? 'Estimated total' : 'Tổng chi phí ước tính'}
          </h2>
          <div className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300">
            {[
              [en ? 'Registration fee' : 'Lệ phí trước bạ', estimate.registrationFee],
              [en ? 'License plate fee' : 'Lệ phí biển số', estimate.licensePlateFee],
              [en ? 'Insurance' : 'Bảo hiểm', estimate.insuranceFee],
              [en ? 'Paperwork service' : 'Dịch vụ giấy tờ', estimate.serviceFee],
            ].map(([label, value]) => (
              <p key={String(label)} className="flex justify-between">
                <span>{label}</span>
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  {formatVnd(Number(value), language)}
                </span>
              </p>
            ))}
            <p className="flex justify-between border-t border-slate-200 pt-2 font-bold text-slate-900 dark:border-slate-800 dark:text-slate-100">
              <span>{en ? 'Estimated total' : 'Tổng ước tính'}</span>
              <span className="text-blue-700 dark:text-blue-400">
                {formatVnd(estimate.totalPrice, language)}
              </span>
            </p>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {en
              ? 'Estimate updates with registration province and paperwork package. All vehicles are handed over in person at the showroom.'
              : 'Ước tính thay đổi theo tỉnh thành đăng ký và gói giấy tờ. Toàn bộ xe được bàn giao trực tiếp tại showroom.'}
          </p>
          <div className="mt-4 space-y-2 border-t border-slate-200 pt-3 text-sm dark:border-slate-700">
            <p className="flex justify-between"><span>{en ? 'Deposit due now' : 'Tiền cọc cần thanh toán'}</span><strong>{depositAmount > 0 ? formatVnd(depositAmount, language) : '—'}</strong></p>
            <p className="flex justify-between"><span>{en ? 'Remaining at dealership' : 'Còn lại tại đại lý'}</span><strong>{formatVnd(Math.max(0, estimate.totalPrice - depositAmount), language)}</strong></p>
          </div>
        </div>

        {/* Customer contact fields */}
        <div className="grid gap-4 sm:grid-cols-2">
          {renderField('userName', en ? 'Full name' : 'Họ và tên')}
          {renderField('userPhone', en ? 'Phone number' : 'Số điện thoại', true, 'tel')}
          {renderField('userCccd', en ? 'ID number' : 'Số CCCD', true)}
          {renderField('province', en ? 'Registration province' : 'Tỉnh/thành đăng ký')}
        </div>

        {/* Handover notice (Showroom only, per scope) */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
          <span className="font-semibold">{en ? 'Handover method:' : 'Hình thức nhận xe:'}</span>{' '}
          {en ? 'In-person pickup at RevHub Showroom' : 'Nhận xe trực tiếp tại Showroom RevHub'}
        </div>

        {/* Paperwork select */}
        <label className="block text-sm font-medium text-slate-800 dark:text-slate-200">
          {en ? 'Paperwork service' : 'Gói giấy tờ'}
          <select
            value={form.paperworkPackage}
            onChange={(event) =>
              setForm({
                ...form,
                paperworkPackage: event.target.value as typeof form.paperworkPackage,
              })
            }
            className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-slate-900 outline-none transition focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-blue-400"
          >
            <option value="FULL">
              {en ? 'Full service (estimate)' : 'Trọn gói (ước tính)'}
            </option>
            <option value="SELF">
              {en ? 'Self-managed paperwork' : 'Tự làm giấy tờ'}
            </option>
          </select>
        </label>

        {error && (
          <p role="alert" className="text-sm font-medium text-rose-600 dark:text-rose-400">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending || !checkoutConfig.data || depositAmount <= 0 || model.stockAvailable <= 0 || !selectedVariant}
          className="h-12 w-full rounded-xl bg-blue-600 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 dark:bg-blue-600 dark:hover:bg-blue-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-600"
        >
          {pending
            ? en
              ? 'Submitting…'
              : 'Đang gửi…'
            : en
              ? 'Continue to deposit payment'
              : 'Tiếp tục thanh toán tiền cọc'}
        </button>
      </form>
    </main>
  );
};
