import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
  Star,
  ShieldCheck,
  FileText,
  Gauge,
  ExternalLink,
} from 'lucide-react';

import { useApp } from '../../../context/AppContext';
import { useCustomerServices } from '../../../services/customer/useCustomerServices';
import { useAsyncResource } from '../../../hooks/useAsyncResource';
import { formatVnd, formatVehicleColor } from '../../../utils/formatters';
import { calculateOnTheRoadPrice, isHighRegistrationFeeArea } from '../../../utils/calc';
import {
  extractDimensionsSpec,
  extractFuelTankSpec,
  extractGroundClearanceSpec,
  extractSeatHeightSpec,
  extractVerifiedSource,
  extractWeightSpec,
  extractWheelbaseSpec,
} from '../../../utils/vehicleSpecs';
import { MotorbikeCard } from './MotorbikeCard';
import type { MotorbikeModel, VehicleReview } from '../../../types';
import { ImageWithFallback } from '../../../components/ui/ImageWithFallback';

const CATEGORY_NAMES = {
  SCOOTER: ['Xe tay ga', 'Scooter'],
  UNDERBONE: ['Xe số', 'Underbone'],
  MANUAL: ['Côn tay', 'Manual clutch'],
  ELECTRIC: ['Xe điện', 'Electric'],
} as const;

export const MotorbikeDetailPage = () => {
  const { modelId = '' } = useParams();
  const { language, currentUser, setActiveModal } = useApp();
  const en = language === 'en';
  const services = useCustomerServices();
  const navigate = useNavigate();

  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [province, setProvince] = useState('TP. Hồ Chí Minh');
  const [paperworkPackage, setPaperworkPackage] = useState<'FULL' | 'SELF'>('FULL');
  const [added, setAdded] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setActiveImageIndex(0);
    setSelectedVariantId('');
    setAdded(false);
    setError('');
  }, [modelId]);

  // Resources
  const resource = useAsyncResource<MotorbikeModel | null>(
    () => services.catalog.byId(modelId),
    [services, modelId]
  );
  const reviewResource = useAsyncResource<VehicleReview[]>(
    () => services.reviews.byModel(modelId),
    [services, modelId]
  );
  const similarResource = useAsyncResource<MotorbikeModel[]>(
    () => services.catalog.list(),
    [services, modelId]
  );

  const model = resource.data;
  const availableVariants = (model?.variants ?? []).filter((variant) => variant.available > 0 && variant.color.trim());
  const selectedVariant = availableVariants.find((variant) => variant.id === selectedVariantId);

  useEffect(() => {
    setSelectedVariantId(availableVariants.length === 1 ? availableVariants[0].id : '');
  }, [modelId, model?.variants]);

  useEffect(() => {
    setAdded(false);
    setError('');
  }, [selectedVariantId]);

  // Early Return States
  if (resource.status === 'loading') {
    return (
      <div className="flex min-h-[50vh] items-center justify-center p-12">
        <div className="size-8 animate-spin rounded-full border-4 border-brand-600 border-t-transparent" />
        <span className="ml-3 text-slate-600 dark:text-slate-400">
          {en ? 'Loading product…' : 'Đang tải sản phẩm…'}
        </span>
      </div>
    );
  }

  if (resource.status === 'error') {
    return (
      <section className="p-12 text-center text-slate-900 dark:text-slate-100">
        <h1 className="text-xl font-bold">
          {en ? 'Could not load this product' : 'Chưa tải được sản phẩm'}
        </h1>
        <button
          onClick={resource.retry}
          className="mt-4 font-semibold text-brand-700 underline dark:text-brand-300"
        >
          {en ? 'Try again' : 'Thử lại'}
        </button>
      </section>
    );
  }

  if (!model) {
    return (
      <section className="p-12 text-center text-slate-900 dark:text-slate-100">
        <h1 className="text-xl font-bold">
          {en ? 'Product not found' : 'Không tìm thấy sản phẩm'}
        </h1>
        <Link to="/catalog" className="mt-4 inline-block font-semibold text-brand-700 underline dark:text-brand-300">
          {en ? 'Back to catalog' : 'Về danh mục'}
        </Link>
      </section>
    );
  }

  // Derived Values
  // Lấy mảng ảnh từ model nếu có (ví dụ model.images), nếu không dùng tạm model.image làm fallback
  const images: string[] =
    (model as unknown as { images?: string[] }).images?.length
      ? (model as unknown as { images: string[] }).images
      : [model.image];

  const price = calculateOnTheRoadPrice(model.basePrice, province, paperworkPackage);
  const isMajorCity = isHighRegistrationFeeArea(province);
  const name = en ? model.nameEn ?? model.name : model.name;

  const reviews = (reviewResource.data ?? [])
    .filter((review) => review.lang === language)
    .slice(0, 4);

  const similar = (similarResource.data ?? [])
    .filter((item) => item.id !== model.id && item.category === model.category)
    .slice(0, 4);

  const weightSpec = extractWeightSpec(model.specs, language);
  const dimensionsSpec = extractDimensionsSpec(model.specs);
  const wheelbaseSpec = extractWheelbaseSpec(model.specs);
  const seatHeightSpec = extractSeatHeightSpec(model.specs);
  const groundClearanceSpec = extractGroundClearanceSpec(model.specs);
  const fuelTankSpec = extractFuelTankSpec(model.specs, model.category);
  const verifiedSource = extractVerifiedSource(model.specs);

  const rawSpecGroups: Array<{ title: string; items: Array<[string, string | null | undefined]> }> = [
    {
      title: en ? 'Chassis & Dimensions' : 'Khung gầm & Kích thước',
      items: [
        [en ? 'Curb / Body Weight' : 'Khối lượng bản thân', weightSpec?.label],
        [en ? 'Dimensions (L × W × H)' : 'Dài × Rộng × Cao', dimensionsSpec],
        [en ? 'Wheelbase' : 'Khoảng cách trục bánh xe', wheelbaseSpec?.label],
        [en ? 'Seat Height' : 'Độ cao yên', seatHeightSpec?.label],
        [en ? 'Ground Clearance' : 'Khoảng sáng gầm xe', groundClearanceSpec?.label],
        [en ? 'Front Tire' : 'Lốp trước', model.specs?.frontTire?.trim()],
        [en ? 'Rear Tire' : 'Lốp sau', model.specs?.rearTire?.trim()],
      ],
    },
    {
      title: en ? 'Engine & Fuel' : 'Động cơ & Nhiên liệu',
      items: [
        [en ? 'Engine Displacement' : 'Dung tích xi-lanh', model.specs?.engineCc != null ? `${model.specs.engineCc} cc` : null],
        [en ? 'Max Power' : 'Công suất tối đa', model.specs?.maxPower?.trim()],
        [
          en ? 'Fuel Consumption' : 'Mức tiêu thụ nhiên liệu',
          model.specs?.fuelConsumptionL100km != null ? `${model.specs.fuelConsumptionL100km} L/100km` : null,
        ],
        [en ? 'Fuel Tank' : 'Dung tích bình xăng', fuelTankSpec?.label],
      ],
    },
    {
      title: en ? 'Safety & Convenience' : 'Tiện ích & An toàn',
      items: [
        [en ? 'Brake System' : 'Hệ thống phanh', model.specs?.brakeType?.trim()],
        [en ? 'Under-seat Storage' : 'Dung tích cốp', model.specs?.trunkVolumeL != null ? `${model.specs.trunkVolumeL} L` : null],
      ],
    },
  ];

  const specGroups: Array<{ title: string; items: [string, string][] }> = rawSpecGroups
    .map((group) => ({
      title: group.title,
      items: group.items.filter((entry): entry is [string, string] => Boolean(entry[1])),
    }))
    .filter((group) => group.items.length > 0);

  const priceBreakdown = [
    [en ? 'Listed price' : 'Giá niêm yết', price.basePrice],
    [en ? `Registration tax (${isMajorCity ? '5%' : '2%'})` : `Lệ phí trước bạ (${isMajorCity ? '5%' : '2%'})`, price.registrationFee],
    [en ? 'License plate fee' : 'Lệ phí cấp biển số', price.licensePlateFee],
    [en ? 'Compulsory insurance' : 'Bảo hiểm TNDS bắt buộc', price.insuranceFee],
    [
      paperworkPackage === 'FULL'
        ? (en ? 'Registration service (Full)' : 'Phí dịch vụ trọn gói')
        : (en ? 'Registration service (Self-managed)' : 'Phí dịch vụ (Tự làm giấy tờ)'),
      price.serviceFee,
    ],
  ];

  // Actions
  const addToCart = async () => {
    setError('');
    if (!selectedVariant) return;
    if (!currentUser) {
      setActiveModal('login');
      return;
    }
    if (currentUser.role !== 'CUST') {
      setError(
        en
          ? 'Please use a customer account to add vehicles to the cart.'
          : 'Vui lòng dùng tài khoản khách hàng để thêm xe vào giỏ.'
      );
      return;
    }
    try {
      await services.cart.upsert({ modelId: model.id, variantId: selectedVariant.id, color: selectedVariant.color });
      setAdded(true);
    } catch {
      setError(
        en
          ? 'Could not add this vehicle. Try again.'
          : 'Chưa thể thêm xe vào giỏ. Vui lòng thử lại.'
      );
    }
  };

  const handlePrevImg = () => {
    setActiveImageIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  };

  const handleNextImg = () => {
    setActiveImageIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-5 pb-28 text-slate-900 dark:text-slate-100 sm:px-6">
      {/* Navigation */}
      <button
        onClick={() => navigate(-1)}
        className="mb-4 inline-flex min-h-10 items-center gap-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
      >
        <ArrowLeft className="size-4" />
        {en ? 'Back' : 'Quay lại'}
      </button>

      {/* TOP SECTION: Carousel & Primary Purchase Info */}
      <div className="grid items-start gap-8 lg:grid-cols-12">
        {/* Left: Image Carousel (7/12 cols) */}
        <div className="space-y-3 lg:col-span-7">
          <div className="group relative flex aspect-[16/11] items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900 sm:aspect-[4/3]">
            <ImageWithFallback
              key={images[activeImageIndex] || model.image}
              src={images[activeImageIndex] || model.image}
              alt={`${name} - ${activeImageIndex + 1}`}
              className="h-full w-full"
              imgClassName="object-contain p-4 transition-all duration-300"
            />

            {/* Navigation buttons */}
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={handlePrevImg}
                  aria-label="Previous image"
                  className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/85 p-2 text-slate-800 shadow-md backdrop-blur transition-opacity hover:bg-white dark:bg-slate-900/85 dark:text-slate-100 dark:hover:bg-slate-900 sm:opacity-0 sm:group-hover:opacity-100"
                >
                  <ChevronLeft className="size-5" />
                </button>
                <button
                  type="button"
                  onClick={handleNextImg}
                  aria-label="Next image"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/85 p-2 text-slate-800 shadow-md backdrop-blur transition-opacity hover:bg-white dark:bg-slate-900/85 dark:text-slate-100 dark:hover:bg-slate-900 sm:opacity-0 sm:group-hover:opacity-100"
                >
                  <ChevronRight className="size-5" />
                </button>

                <div className="absolute bottom-3 right-3 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
                  {activeImageIndex + 1} / {images.length}
                </div>
              </>
            )}
          </div>

          {/* Thumbnails row */}
          {images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
              {images.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveImageIndex(idx)}
                  className={`relative aspect-[4/3] w-20 flex-shrink-0 overflow-hidden rounded-lg border-2 bg-slate-50 transition-all dark:bg-slate-800 ${
                    activeImageIndex === idx
                      ? 'border-brand-600 ring-2 ring-brand-600/20 dark:border-brand-400'
                      : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <img
                    src={img}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Key Summary & Action Card (5/12 cols) */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:sticky lg:top-6 lg:col-span-5">
          <p className="text-xs font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300">
            {model.brand} · {CATEGORY_NAMES[model.category][en ? 1 : 0]}
          </p>

          <h1 className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-slate-100 sm:text-3xl">
            {name}
          </h1>

          <div className="mt-2.5 flex items-center gap-1.5 text-sm text-amber-500">
            <Star className="size-4 fill-current" />
            <span className="font-semibold text-slate-800 dark:text-slate-200">{model.rating.toFixed(1)}</span>
            <span className="text-slate-400">
              ({model.reviewsCount} {en ? 'reviews' : 'đánh giá'})
            </span>
          </div>

          {/* Price */}
          <div className="mt-4 border-y border-slate-100 py-3 dark:border-slate-800">
            <span className="block text-xs text-slate-500 dark:text-slate-400">
              {en ? 'Base price' : 'Giá niêm yết chính hãng'}
            </span>
            <span className="text-3xl font-extrabold tracking-tight text-brand-700 dark:text-brand-300">
              {formatVnd(model.basePrice, language)}
            </span>
          </div>

          {/* Availability badge */}
          <div className="mt-4">
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
                model.stockAvailable > 0
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
              }`}
            >
              {en
                ? model.stockAvailable > 0
                  ? `In stock (${model.stockAvailable} units)`
                  : 'Out of stock'
                : model.stockAvailable > 0
                  ? `Còn hàng (${model.stockAvailable} xe sẵn có)`
                  : 'Tạm hết hàng'}
            </span>
          </div>

          {/* Color Selection */}
          <div className="mt-5">
            <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">
              {en ? 'Select color' : 'Chọn màu xe'}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {availableVariants.map((variant) => (
                <button
                  key={variant.id}
                  type="button"
                  onClick={() => setSelectedVariantId(variant.id)}
                  className={`flex items-center justify-center rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all ${
                    selectedVariantId === variant.id
                      ? 'border-brand-600 bg-brand-50 text-brand-800 ring-2 ring-brand-600/20 dark:border-brand-400 dark:bg-brand-950/60 dark:text-brand-200'
                      : 'border-slate-200 text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:text-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  {formatVehicleColor(variant.color, language)} · {variant.available}
                </button>
              ))}
            </div>
            {availableVariants.length === 0 && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {en ? 'No color with available vehicles.' : 'Không có màu xe còn hàng.'}
              </p>
            )}
          </div>

          {/* Cart CTA */}
          <button
            disabled={!selectedVariant}
            onClick={addToCart}
            className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-700 font-semibold text-white shadow-xs transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:bg-slate-300 dark:disabled:bg-slate-700"
          >
            {added ? (
              <>
                <Check className="size-5" />
                {en ? 'Added to cart' : 'Đã thêm vào giỏ'}
              </>
            ) : (
              <>
                <ShoppingBag className="size-5" />
                {en ? 'Add to cart' : 'Thêm vào giỏ'}
              </>
            )}
          </button>

          {error && (
            <p role="alert" className="mt-2 text-center text-sm text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}

          <Link
            to="/cart"
            className="mt-3 block text-center text-sm font-medium text-brand-700 hover:underline dark:text-brand-300"
          >
            {en ? 'View shopping cart' : 'Xem giỏ hàng'}
          </Link>
        </div>
      </div>

      {/* BOTTOM SECTION: Detailed Specs, Description & On-Road Price */}
      <div className="mt-12 grid items-stretch gap-6 lg:grid-cols-12">
        {/* Left: Description & Specifications (7/12 cols) */}
        <div className="flex flex-col gap-6 lg:col-span-7">
          <section className="flex min-h-[220px] flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-slate-100">
              <FileText className="size-5 text-brand-700 dark:text-brand-300" />
              {en ? 'Overview & Highlights' : 'Tổng quan & Đặc điểm nổi bật'}
            </h2>
            <div className="flex-1 whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
              {model.descriptionEn || model.description ? (
                en ? (model.descriptionEn ?? model.description) : model.description
              ) : (
                <p className="italic text-slate-400">
                  {en ? 'No detailed description available.' : 'Chưa có thông tin mô tả chi tiết.'}
                </p>
              )}
            </div>
          </section>

          {/* Specifications */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-slate-100">
              <Gauge className="size-5 text-brand-700 dark:text-brand-300" />
              {en ? 'Key Specifications' : 'Thông số kỹ thuật'}
            </h2>
            {specGroups.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                {en
                  ? 'Verified technical specifications for this model are being updated.'
                  : 'Thông số kỹ thuật kiểm chứng của mẫu xe này đang được cập nhật.'}
              </p>
            ) : (
              <div className="space-y-5">
                {specGroups.map((group) => (
                  <div key={group.title}>
                    <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300">
                      {group.title}
                    </h3>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {group.items.map(([label, value]) => (
                        <div key={label} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/60">
                          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
                          <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-100 sm:text-base">
                            {value}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {verifiedSource && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <span>
                  {en ? 'Verified specification source:' : 'Nguồn thông số kiểm chứng:'}{' '}
                  {verifiedSource.url ? (
                    <a
                      href={verifiedSource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-brand-700 underline-offset-2 hover:underline dark:text-brand-300"
                    >
                      {verifiedSource.name ?? verifiedSource.url}
                      <ExternalLink className="size-3" />
                    </a>
                  ) : (
                    <strong className="font-semibold text-slate-700 dark:text-slate-200">
                      {verifiedSource.name}
                    </strong>
                  )}
                </span>
                {verifiedSource.checkedAt && (
                  <span>
                    {en ? `Updated: ${verifiedSource.checkedAt}` : `Đối chiếu: ${verifiedSource.checkedAt}`}
                  </span>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Right: On-Road Breakdown (5/12 cols) */}
        <div className="flex flex-col lg:col-span-5">
          <section className="flex flex-1 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-5 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {en ? 'Estimated on-road price' : 'Ước tính giá lăn bánh'}
                </h2>
              </div>

              <div className="mt-4 space-y-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {en ? 'Registration province / city' : 'Tỉnh / thành phố đăng ký'}
                  <select
                    aria-label={en ? 'Registration province / city' : 'Tỉnh / thành phố đăng ký'}
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="TP. Hồ Chí Minh">TP. Hồ Chí Minh (Khu vực I - 5%)</option>
                    <option value="Hà Nội">Hà Nội (Khu vực I - 5%)</option>
                    <option value="Đà Nẵng">Đà Nẵng (Khu vực II - 5%)</option>
                    <option value="Hải Phòng">Hải Phòng (Khu vực II - 5%)</option>
                    <option value="Cần Thơ">Cần Thơ (Khu vực II - 5%)</option>
                    <option value="Huế">Huế (Khu vực II - 5%)</option>
                    <option value="Bình Dương">Bình Dương (Khu vực II - 2%)</option>
                    <option value="Tỉnh/thành khác">
                      {en ? 'Other provinces (2%)' : 'Tỉnh/thành khác (2%)'}
                    </option>
                  </select>
                </label>

                <div>
                  <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {en ? 'Paperwork package' : 'Gói dịch vụ giấy tờ'}
                  </span>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaperworkPackage('FULL')}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition ${
                        paperworkPackage === 'FULL'
                          ? 'border-brand-600 bg-brand-50 text-brand-800 dark:border-brand-400 dark:bg-brand-950/60 dark:text-brand-200'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      {en ? 'Full service (1,500,000 ₫)' : 'Trọn gói (1.500.000 ₫)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaperworkPackage('SELF')}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition ${
                        paperworkPackage === 'SELF'
                          ? 'border-brand-600 bg-brand-50 text-brand-800 dark:border-brand-400 dark:bg-brand-950/60 dark:text-brand-200'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      {en ? 'Self-managed (0 ₫)' : 'Tự làm (0 ₫)'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-5 space-y-3.5 text-sm">
                {priceBreakdown.map(([label, fee]) => (
                  <div key={label} className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                    <span>{label}</span>
                    <span className="font-medium text-slate-800 dark:text-slate-100">
                      {formatVnd(Number(fee), language)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-base font-bold text-slate-900 dark:border-slate-800 dark:text-slate-100">
              <span>{en ? 'Total on-road' : 'Tổng lăn bánh'}</span>
              <span className="text-xl text-brand-700 dark:text-brand-300">{formatVnd(price.totalPrice, language)}</span>
            </div>
          </section>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="mt-12">
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          {en ? 'Customer reviews' : 'Đánh giá từ khách hàng'}
        </h2>

        {reviewResource.status === 'loading' ? (
          <p className="py-4 text-sm text-slate-500 dark:text-slate-400">
            {en ? 'Loading reviews…' : 'Đang tải đánh giá…'}
          </p>
        ) : reviews.length ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {reviews.map((review) => (
              <article
                key={review.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-slate-900 dark:text-slate-100">{review.userName}</h3>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-600 dark:bg-amber-950/60 dark:text-amber-300">
                    ★ {((review.ratingFuel + review.ratingComfort) / 2).toFixed(1)}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
                  {review.comment}
                </p>
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            {en
              ? 'No reviews in this language yet.'
              : 'Chưa có đánh giá ở ngôn ngữ này.'}
          </p>
        )}

        <div className="mt-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {en
                ? 'Reviews are verified for completed showroom handovers. After receiving your motorcycle, submit your review directly from your order details.'
                : 'Đánh giá chỉ mở cho khách hàng đã hoàn tất nhận xe tại showroom. Sau khi nhận xe, bạn có thể gửi đánh giá trực tiếp trong chi tiết đơn hàng.'}
            </p>
            {currentUser ? (
              <Link
                to="/orders"
                className="mt-3 inline-flex min-h-10 items-center rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
              >
                {en ? 'Go to my orders' : 'Xem đơn hàng của tôi'}
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setActiveModal('login')}
                className="mt-3 min-h-10 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
              >
                {en ? 'Sign in' : 'Đăng nhập'}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Similar Items Section */}
      <section className="mt-12">
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          {en ? 'Similar motorcycles' : 'Mẫu xe tương tự'}
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {similar.map((item) => (
            <MotorbikeCard
              key={item.id}
              model={item}
              onSelect={() => navigate(`/products/${item.id}`)}
            />
          ))}
        </div>
      </section>
    </div>
  );
};
