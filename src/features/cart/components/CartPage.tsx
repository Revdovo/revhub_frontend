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

  const cart = useAsyncResource<CartItem[]>(() => services.cart.list(), [services]);
  const models = useAsyncResource<MotorbikeModel[]>(() => services.catalog.list(), [services]);

  const items = (cart.data ?? [])
    .map((item) => ({
      ...item,
      model: models.data?.find((model) => model.id === item.modelId),
    }))
    .filter((item) => item.model);

  const subtotal = items.reduce(
    (sum, item) => sum + (item.model?.basePrice ?? 0),
    0
  );

  const updateCart = async (operation: () => Promise<unknown>) => {
    setMutationError(false);
    try {
      await operation();
      cart.retry();
    } catch {
      setMutationError(true);
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 pb-28">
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
            {items.map(
              ({ model, color, variantId }) =>
                model && (
                  <article
                    key={model.id}
                    className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-3 sm:gap-4"
                  >
                    <img
                      src={model.image}
                      alt=""
                      className="size-20 rounded-xl object-cover sm:size-24"
                    />

                    <div className="min-w-0 flex-1">
                      <Link to={`/products/${model.id}`} className="font-bold">
                        {en ? model.nameEn ?? model.name : model.name}
                      </Link>
                      <p className="mt-1 text-xs text-slate-500">
                        {model.brand} · {model.year}
                      </p>

                      <label className="mt-2 flex items-center gap-2 text-xs text-slate-600">
                        {en ? 'Color' : 'Màu'}
                        <select
                          aria-label={en ? 'Change color' : 'Đổi màu'}
                          value={model.variants?.some((variant) => variant.id === variantId && variant.available > 0) ? variantId : ''}
                          onChange={(event) =>
                            void updateCart(() =>
                              services.cart.upsert({
                                modelId: model.id,
                                variantId: event.target.value,
                                color: model.variants?.find((variant) => variant.id === event.target.value)?.color ?? '',
                              })
                            )
                          }
                          className="h-8 rounded-lg border border-slate-200 px-2"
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
                        <p className="mt-1 text-xs text-rose-700">
                          {en ? 'This color is no longer available. Choose another color.' : 'Màu này không còn hàng. Vui lòng chọn màu khác.'}
                        </p>
                      )}

                      <p className="mt-2 font-semibold text-blue-800">
                        {formatVnd(model.basePrice, language)}
                      </p>
                    </div>

                    <div className="flex flex-col justify-between">
                      <button
                        aria-label={en ? 'Remove item' : 'Xóa sản phẩm'}
                        onClick={() => void updateCart(() => services.cart.remove(model.id))}
                        className="grid size-10 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
                      >
                        <Trash2 className="size-4" />
                      </button>

                      <button
                        disabled={!model.stockAvailable || !model.variants?.some((variant) => variant.id === variantId && variant.available > 0)}
                        onClick={() => navigate(`/checkout/${model.id}`)}
                        className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-700 px-3 text-sm font-semibold text-white disabled:bg-slate-400"
                      >
                        {en ? 'Reserve' : 'Đặt xe'}
                        <ArrowRight className="size-4" />
                      </button>
                    </div>
                  </article>
                )
            )}
          </div>

          {/* Subtotal Summary */}
          <div className="mt-5 rounded-2xl bg-white p-4 text-right shadow-sm">
            <p className="text-sm text-slate-500">
              {en ? 'Estimated listed-price subtotal' : 'Tạm tính theo giá niêm yết'}
            </p>
            <p className="mt-1 text-xl font-bold">
              {formatVnd(subtotal, language)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {en ? 'Fees are calculated at checkout.' : 'Phí được ước tính ở bước đặt xe.'}
            </p>
          </div>
        </>
      ) : (
        /* Empty State */
        <div className="mt-8 rounded-2xl bg-white p-10 text-center">
          <h2 className="text-lg font-semibold">
            {en ? 'Your cart is empty' : 'Giỏ hàng đang trống'}
          </h2>
          <button
            onClick={() => navigate('/catalog')}
            className="mt-4 rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white"
          >
            {en ? 'Explore catalog' : 'Khám phá danh mục'}
          </button>
        </div>
      )}
    </main>
  );
};
