import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowRight, Trash2 } from 'lucide-react';

import { useApp } from '../../../context/AppContext';
import { useCustomerServices } from '../../../services/customer/useCustomerServices';
import { useAsyncResource } from '../../../hooks/useAsyncResource';
import { formatVnd, formatVehicleColor } from '../../../utils/formatters';
import type { MotorbikeModel } from '../../../types';
import type { CartItem } from '../../../services/customer/contracts';

export const CartPage = () => {
  const { language } = useApp();
  const en = language === 'en';
  const services = useCustomerServices();
  const navigate = useNavigate();

  const [mutationError, setMutationError] = useState(false);
  const [mutatingId, setMutatingId] = useState<string | null>(null);

  const cart = useAsyncResource<CartItem[]>(() => services.cart.list(), [services]);
  const models = useAsyncResource<MotorbikeModel[]>(() => services.catalog.list(), [services]);

  const items = (cart.data ?? [])
    .map((item) => ({
      ...item,
      model: models.data?.find((model) => model.id === item.modelId),
    }));

  const subtotal = items.reduce(
    (sum, item) => sum + (item.model?.basePrice ?? 0),
    0
  );

  const updateCart = async (itemId: string, operation: () => Promise<unknown>) => {
    if (mutatingId) return;
    setMutationError(false);
    setMutatingId(itemId);
    try {
      await operation();
      cart.retry();
    } catch {
      setMutationError(true);
    } finally {
      setMutatingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 pb-28">
      {/* Header */}
      <h1 className="text-3xl font-bold">
        {en ? 'Your cart' : 'Giỏ hàng của bạn'}
      </h1>
      <p className="mt-2 text-sm text-slate-500">
        {en
          ? 'Reserve one motorcycle per order. Other items stay in your cart.'
          : 'Mỗi đơn đặt một xe; các mẫu còn lại vẫn được giữ trong giỏ.'}
      </p>

      {/* Mutation Error Alert */}
      {mutationError && (
        <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">
          {en
            ? 'The cart could not be updated. Please try again.'
            : 'Chưa thể cập nhật giỏ hàng. Vui lòng thử lại.'}
        </p>
      )}

      {/* Content States */}
      {cart.status === 'loading' || models.status === 'loading' ? (
        <p className="py-12 text-center">
          {en ? 'Loading cart…' : 'Đang tải giỏ hàng…'}
        </p>
      ) : cart.status === 'error' || models.status === 'error' ? (
        <div className="py-12 text-center">
          <p>{en ? 'Could not load your cart.' : 'Chưa tải được giỏ hàng.'}</p>
          <button
            onClick={() => {
              cart.retry();
              models.retry();
            }}
            className="mt-3 text-blue-700 underline"
          >
            {en ? 'Try again' : 'Thử lại'}
          </button>
        </div>
      ) : items.length ? (
        <>
          {/* Cart Item List */}
          <div className="mt-6 space-y-3">
            {items.map(({ modelId, model, variantId }) =>
              model ? (
                <article
                  key={model.id}
                  className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:gap-4"
                >
                  <div className="flex gap-3 sm:contents">
                    <img
                      src={model.image}
                      alt=""
                      className="size-20 shrink-0 rounded-xl bg-slate-100 object-cover dark:bg-slate-800 sm:size-24"
                    />

                    <div className="min-w-0 flex-1">
                      <Link to={`/products/${model.id}`} className="font-bold text-slate-900 hover:underline dark:text-slate-100">
                        {en ? model.nameEn ?? model.name : model.name}
                      </Link>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {model.brand} · {model.year}
                      </p>

                      <label className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                        <span>{en ? 'Color' : 'Màu'}</span>
                        <select
                          aria-label={en ? 'Change color' : 'Đổi màu'}
                          disabled={mutatingId === model.id}
                          value={model.variants?.some((variant) => variant.id === variantId && variant.available > 0) ? variantId : ''}
                          onChange={(event) => {
                            const nextVariantId = event.target.value;
                            if (!nextVariantId) return;
                            void updateCart(model.id, () =>
                              services.cart.upsert({
                                modelId: model.id,
                                variantId: nextVariantId,
                                color: model.variants?.find((variant) => variant.id === nextVariantId)?.color ?? '',
                              })
                            );
                          }}
                          className="h-9 w-full max-w-full rounded-lg border border-slate-200 bg-white px-2 text-slate-900 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 sm:w-auto"
                        >
                          <option value="">{en ? 'Choose an available color' : 'Chọn màu còn hàng'}</option>
                          {(model.variants ?? []).filter((variant) => variant.available > 0).map((variant) => (
                            <option key={variant.id} value={variant.id}>
                              {formatVehicleColor(variant.color, language)} ({variant.available})
                            </option>
                          ))}
                        </select>
                      </label>
                      {!model.variants?.some((variant) => variant.id === variantId && variant.available > 0) && (
                        <p className="mt-1 text-xs text-rose-700 dark:text-rose-400">
                          {en ? 'This color is no longer available. Choose another color.' : 'Màu này không còn hàng. Vui lòng chọn màu khác.'}
                        </p>
                      )}

                      <p className="mt-2 font-semibold text-brand-700 dark:text-brand-300">
                        {formatVnd(model.basePrice, language)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-2 dark:border-slate-800 sm:flex-col sm:items-end sm:justify-between sm:border-t-0 sm:pt-0">
                    <button
                      aria-label={en ? 'Remove item' : 'Xóa sản phẩm'}
                      disabled={mutatingId === model.id}
                      onClick={() => void updateCart(model.id, () => services.cart.remove(model.id))}
                      className="grid size-10 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800"
                    >
                      <Trash2 className="size-4" />
                    </button>

                    <button
                      disabled={!model.stockAvailable || !variantId || mutatingId === model.id || !model.variants?.some((variant) => variant.id === variantId && variant.available > 0)}
                      onClick={() => navigate(`/checkout/${model.id}`)}
                      className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-700 px-3.5 text-sm font-semibold text-white transition hover:bg-brand-800 disabled:bg-slate-400 dark:disabled:bg-slate-700"
                    >
                      {en ? 'Reserve' : 'Đặt xe'}
                      <ArrowRight className="size-4" />
                    </button>
                  </div>
                </article>
              ) : (
                <article
                  key={modelId}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50/60 p-4 shadow-xs dark:border-rose-900/50 dark:bg-rose-950/20"
                >
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      {en ? 'Discontinued or unlisted vehicle' : 'Mẫu xe đã ngừng kinh doanh hoặc tạm ẩn'}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {en ? 'Remove this item to keep your cart clean.' : 'Hãy xóa mục này khỏi giỏ hàng.'}
                    </p>
                  </div>
                  <button
                    aria-label={en ? 'Remove item' : 'Xóa sản phẩm'}
                    disabled={mutatingId === modelId}
                    onClick={() => void updateCart(modelId, () => services.cart.remove(modelId))}
                    className="grid size-10 place-items-center rounded-lg text-rose-700 hover:bg-rose-100 disabled:opacity-40 dark:text-rose-300 dark:hover:bg-rose-900/40"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </article>
              )
            )}
          </div>

          {/* Subtotal Summary */}
          <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 text-right shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {en ? 'Estimated listed-price subtotal' : 'Tạm tính theo giá niêm yết'}
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
              {formatVnd(subtotal, language)}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {en ? 'Fees are calculated at checkout.' : 'Phí được ước tính ở bước đặt xe.'}
            </p>
          </div>
        </>
      ) : (
        /* Empty State */
        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {en ? 'Your cart is empty' : 'Giỏ hàng đang trống'}
          </h2>
          <button
            onClick={() => navigate('/catalog')}
            className="mt-4 rounded-xl bg-brand-700 px-5 py-3 text-sm font-semibold text-white hover:bg-brand-800"
          >
            {en ? 'Explore catalog' : 'Khám phá danh mục'}
          </button>
        </div>
      )}
    </div>
  );
};
