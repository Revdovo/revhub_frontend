import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useApp } from '../../../context/AppContext';
import type { MotorbikeModel } from '../../../types';
import type { CartItem, ServiceFailure } from '../../../services/customer/contracts';
import { useCustomerServices } from '../../../services/customer/useCustomerServices';
import { useAsyncResource } from '../../../hooks/useAsyncResource';
import { formatVnd, formatVehicleColor } from '../../../utils/formatters';
import { calculateOnTheRoadPrice } from '../../../utils/calc';
import { VIETNAM_PROVINCES } from '../../../utils/provinces';
import { ImageWithFallback } from '../../../components/ui/ImageWithFallback';

const CHECKOUT_MAX_LENGTH: Record<'userName' | 'userPhone' | 'userCccd' | 'province', number> = {
  userName: 120,
  userPhone: 15,
  userCccd: 12,
  province: 80,
};

export const CheckoutPage = () => {
  const { modelId = '' } = useParams();
  const { language, currentUser } = useApp();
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
    userName: currentUser?.name ?? '',
    userPhone: currentUser?.phone ?? '',
    userCccd: '',
    province: '',
    deliveryMethod: 'STORE' as const,
    paperworkPackage: 'FULL' as 'SELF' | 'FULL',
  });

  useEffect(() => {
    if (!currentUser) return;
    setForm((prev) => ({
      ...prev,
      userName: prev.userName || currentUser.name || '',
      userPhone: prev.userPhone || currentUser.phone || '',
    }));
  }, [currentUser?.id, currentUser?.name, currentUser?.phone]);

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

    const cleanName = form.userName.trim();
    const cleanPhone = form.userPhone.replace(/[\s.-]/g, '').trim();
    const cleanCccd = form.userCccd.trim();
    const cleanProvince = form.province.trim();

    if (!cleanName || !cleanPhone || !cleanCccd || !cleanProvince) {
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
        userName: cleanName,
        userPhone: cleanPhone,
        userCccd: cleanCccd,
        province: cleanProvince,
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
        const mappedErrors: Record<string, string> = {};
        if (failure.fieldErrors.userName || failure.fieldErrors.fullName) {
          mappedErrors.userName = failure.fieldErrors.userName ?? failure.fieldErrors.fullName;
        }
        if (failure.fieldErrors.userPhone || failure.fieldErrors.phone) {
          mappedErrors.userPhone = failure.fieldErrors.userPhone ?? failure.fieldErrors.phone;
        }
        if (failure.fieldErrors.userCccd || failure.fieldErrors.identityNumber) {
          mappedErrors.userCccd = failure.fieldErrors.userCccd ?? failure.fieldErrors.identityNumber;
        }
        if (failure.fieldErrors.province) {
          mappedErrors.province = failure.fieldErrors.province;
        }
        setFieldErrors(Object.keys(mappedErrors).length ? mappedErrors : failure.fieldErrors);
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
      } else if (/failed to fetch|networkerror|load failed/i.test(failure.message ?? '')) {
        setError(
          en
            ? 'Network connection lost. Please check your connection and try again.'
            : 'Mất kết nối mạng. Vui lòng kiểm tra kết nối và thử lại.'
        );
      } else {
        setError(
          failure.message?.trim() ||
            (en
              ? 'Could not submit your reservation. Please try again.'
              : 'Chưa thể gửi yêu cầu đặt xe. Vui lòng thử lại.')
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
      <div className="p-12 text-center text-slate-900 dark:text-slate-100">
        <h1 className="font-bold">
          {en ? 'Could not load this product' : 'Chưa tải được thông tin xe'}
        </h1>
        <button
          type="button"
          onClick={product.retry}
          className="mt-3 font-semibold text-brand-700 underline hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-200"
        >
          {en ? 'Try again' : 'Thử lại'}
        </button>
      </div>
    );
  }

  if (!model) {
    return (
      <div className="p-12 text-center text-slate-900 dark:text-slate-100">
        <h1 className="font-bold">
          {en ? 'Product unavailable' : 'Không tìm thấy xe'}
        </h1>
        <Link
          to="/catalog"
          className="mt-3 inline-block font-semibold text-brand-700 underline hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-200"
        >
          {en ? 'Back to catalog' : 'Về danh mục'}
        </Link>
      </div>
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
        maxLength={CHECKOUT_MAX_LENGTH[key]}
        aria-invalid={Boolean(fieldErrors[key])}
        value={form[key]}
        onChange={(event) => {
          setFieldErrors((prev) => {
            if (!prev[key]) return prev;
            const next = { ...prev };
            delete next[key];
            return next;
          });
          setForm((prev) => ({ ...prev, [key]: event.target.value }));
        }}
        className={`mt-1.5 h-11 w-full rounded-xl border bg-white px-3.5 text-sm text-slate-900 outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-100 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-brand-400 dark:focus:ring-brand-900 ${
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
    <div className="mx-auto max-w-6xl px-4 py-6 pb-28 text-slate-900 dark:text-slate-100 sm:px-6 lg:px-8">
      <p className="text-xs font-bold uppercase tracking-widest text-brand-700 dark:text-brand-300">
        {en ? 'Deposit checkout' : 'Thanh toán tiền cọc'}
      </p>
      <h1 className="mt-1.5 text-3xl font-bold tracking-tight">
        {en ? 'Checkout' : 'Thông tin đặt xe'}
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
        {en
          ? `Reserve this exact VIN for ${holdMinutes} minutes, then pay the deposit online. The remaining balance is paid at the dealership.`
          : `Xe đúng VIN và màu đã chọn được giữ trong ${holdMinutes} phút. Thanh toán tiền cọc trực tuyến; phần còn lại trả tại đại lý.`}
      </p>

      {checkoutConfig.status === 'loading' && (
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          {en ? 'Loading payment settings…' : 'Đang tải cấu hình thanh toán…'}
        </p>
      )}
      {checkoutConfig.status === 'error' && (
        <button
          type="button"
          onClick={checkoutConfig.retry}
          className="mt-2 text-xs font-semibold text-brand-700 underline dark:text-brand-300"
        >
          {en ? 'Retry payment settings' : 'Tải lại cấu hình thanh toán'}
        </button>
      )}

      <form onSubmit={submit} className="mt-6 grid items-start gap-6 lg:grid-cols-12">
        {/* Left Column: Steps 1-3 */}
        <div className="space-y-5 lg:col-span-7">
          {/* Step 1: Variant / Color */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2.5">
              <span className="grid size-7 place-items-center rounded-full bg-brand-700 text-xs font-bold text-white">
                1
              </span>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {en ? 'Vehicle color & availability' : 'Chọn phiên bản & màu xe'}
              </h2>
            </div>

            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              {selectedVariant
                ? `${en ? 'Selected:' : 'Đang chọn:'} ${formatVehicleColor(selectedVariant.color, language)} (${selectedVariant.available} ${en ? 'available' : 'xe sẵn có'})`
                : en
                  ? 'No available color selected'
                  : 'Chưa chọn màu còn xe'}
            </p>

            {availableVariants.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {availableVariants.map((variant) => {
                  const active = selectedVariant?.id === variant.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => setPickedVariantId(variant.id)}
                      className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                        active
                          ? 'border-brand-700 bg-brand-50 text-brand-800 ring-2 ring-brand-500/20 dark:border-brand-400 dark:bg-brand-950/60 dark:text-brand-200'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {formatVehicleColor(variant.color, language)} · {variant.available}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Step 2: Buyer Contact Details */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2.5">
              <span className="grid size-7 place-items-center rounded-full bg-brand-700 text-xs font-bold text-white">
                2
              </span>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {en ? 'Buyer & registration information' : 'Thông tin người mua & đăng ký xe'}
              </h2>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {renderField('userName', en ? 'Full name' : 'Họ và tên')}
              {renderField('userPhone', en ? 'Phone number' : 'Số điện thoại', true, 'tel')}
              {renderField('userCccd', en ? 'ID number' : 'Số CCCD', true)}
              <label className="block text-sm font-medium text-slate-800 dark:text-slate-200">
                {en ? 'Registration province' : 'Tỉnh/thành đăng ký'}
                <span className="text-rose-600 dark:text-rose-400"> *</span>
                <select
                  required
                  aria-invalid={Boolean(fieldErrors.province)}
                  value={form.province}
                  onChange={(event) => {
                    setFieldErrors((prev) => {
                      if (!prev.province) return prev;
                      const next = { ...prev };
                      delete next.province;
                      return next;
                    });
                    setForm((prev) => ({ ...prev, province: event.target.value }));
                  }}
                  className={`mt-1.5 h-11 w-full rounded-xl border bg-white px-3.5 text-sm text-slate-900 outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-100 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-brand-400 dark:focus:ring-brand-900 ${
                    fieldErrors.province
                      ? 'border-rose-500 dark:border-rose-400'
                      : 'border-slate-300 dark:border-slate-700'
                  }`}
                >
                  <option value="">{en ? 'Select province/city' : 'Chọn tỉnh/thành phố'}</option>
                  {VIETNAM_PROVINCES.map((province) => (
                    <option key={province} value={province}>
                      {province}
                    </option>
                  ))}
                </select>
                {fieldErrors.province && (
                  <span className="mt-1 block text-xs text-rose-600 dark:text-rose-400">
                    {fieldErrors.province}
                  </span>
                )}
              </label>
            </div>
          </section>

          {/* Step 3: Handover & Paperwork Package */}
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2.5">
              <span className="grid size-7 place-items-center rounded-full bg-brand-700 text-xs font-bold text-white">
                3
              </span>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {en ? 'Handover & paperwork service' : 'Hình thức nhận xe & gói giấy tờ'}
              </h2>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
              <span className="font-semibold">{en ? 'Handover method:' : 'Hình thức nhận xe:'}</span>{' '}
              {en ? 'In-person pickup at RevHub Showroom' : 'Nhận xe trực tiếp tại Showroom RevHub'}
            </div>

            <div>
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                {en ? 'Paperwork service' : 'Gói giấy tờ'}
              </p>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                {([
                  {
                    value: 'FULL',
                    title: en ? 'Full service (estimate)' : 'Trọn gói (ước tính)',
                    desc: en ? 'Showroom handles tax & plate registration.' : 'Showroom hỗ trợ làm thuế trước bạ & biển số.',
                  },
                  {
                    value: 'SELF',
                    title: en ? 'Self-managed paperwork' : 'Tự làm giấy tờ',
                    desc: en ? 'You handle vehicle registration independently.' : 'Bạn tự thực hiện thủ tục đăng ký biển số.',
                  },
                ] as const).map((pkg) => {
                  const selected = form.paperworkPackage === pkg.value;
                  return (
                    <label
                      key={pkg.value}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 transition ${
                        selected
                          ? 'border-brand-700 bg-brand-50/70 dark:border-brand-400 dark:bg-brand-950/50'
                          : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="paperworkPackage"
                        value={pkg.value}
                        checked={selected}
                        onChange={() => setForm({ ...form, paperworkPackage: pkg.value })}
                        className="mt-0.5 size-4 accent-brand-700"
                      />
                      <span>
                        <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {pkg.title}
                        </span>
                        <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                          {pkg.desc}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Sticky Order Summary */}
        <aside className="lg:sticky lg:top-6 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <div className="flex items-center gap-3.5 border-b border-slate-100 pb-4 dark:border-slate-800">
              <ImageWithFallback
                src={model.image ?? ''}
                alt={en ? model.nameEn ?? model.name : model.name}
                className="size-20 shrink-0 rounded-xl bg-slate-100 dark:bg-slate-800"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300">
                  {model.brand}
                </p>
                <h2 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
                  {en ? model.nameEn ?? model.name : model.name}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {selectedVariant ? formatVehicleColor(selectedVariant.color, language) : '—'}
                </p>
                <p className="mt-1 text-sm font-bold text-brand-700 dark:text-brand-300">
                  {formatVnd(model.basePrice, language)}
                </p>
              </div>
            </div>

            <div className="mt-4">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {en ? 'Estimated total' : 'Tổng chi phí ước tính'}
              </h3>
              <div className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300">
                {[
                  [en ? 'Registration fee' : 'Lệ phí trước bạ', estimate.registrationFee],
                  [en ? 'License plate fee' : 'Lệ phí biển số', estimate.licensePlateFee],
                  [en ? 'Insurance' : 'Bảo hiểm', estimate.insuranceFee],
                  [en ? 'Paperwork service' : 'Dịch vụ giấy tờ', estimate.serviceFee],
                ].map(([label, value]) => (
                  <p key={String(label)} className="flex justify-between gap-2">
                    <span>{label}</span>
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {formatVnd(Number(value), language)}
                    </span>
                  </p>
                ))}
                <p className="flex justify-between border-t border-slate-200 pt-2.5 text-base font-bold text-slate-900 dark:border-slate-800 dark:text-slate-100">
                  <span>{en ? 'Estimated total' : 'Tổng ước tính'}</span>
                  <span className="text-brand-700 dark:text-brand-300">
                    {formatVnd(estimate.totalPrice, language)}
                  </span>
                </p>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                {en
                  ? 'Estimate updates with registration province and paperwork package.'
                  : 'Ước tính tự động cập nhật theo tỉnh thành đăng ký và gói giấy tờ.'}
              </p>
            </div>

            <div className="mt-4 space-y-2 rounded-xl bg-brand-50 p-3.5 text-sm dark:bg-brand-950/60">
              <p className="flex justify-between font-bold text-brand-900 dark:text-brand-100">
                <span>{en ? 'Deposit due now' : 'Tiền cọc cần thanh toán'}</span>
                <span>{depositAmount > 0 ? formatVnd(depositAmount, language) : '—'}</span>
              </p>
              <p className="flex justify-between text-xs text-brand-800/80 dark:text-brand-200/80">
                <span>{en ? 'Remaining at dealership' : 'Còn lại tại đại lý'}</span>
                <strong>{formatVnd(Math.max(0, estimate.totalPrice - depositAmount), language)}</strong>
              </p>
            </div>

            {error && (
              <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm font-medium text-rose-600 dark:bg-rose-950/40 dark:text-rose-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={pending || !checkoutConfig.data || depositAmount <= 0 || model.stockAvailable <= 0 || !selectedVariant}
              className="mt-5 h-12 w-full rounded-xl bg-brand-700 font-semibold text-white shadow-xs transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-600"
            >
              {pending
                ? en
                  ? 'Submitting…'
                  : 'Đang gửi…'
                : en
                  ? 'Continue to deposit payment'
                  : 'Tiếp tục thanh toán tiền cọc'}
            </button>
          </div>
        </aside>
      </form>
    </div>
  );
};
