import { useState } from 'react';
import type { FC } from 'react';
import { Heart, Scale, Star } from 'lucide-react';

import type { MotorbikeModel } from '../../../types';
import { useAsyncResource } from '../../../hooks/useAsyncResource';
import { useCustomerServices } from '../../../services/customer/useCustomerServices';

interface MotorbikeCardProps {
  model: MotorbikeModel;
  onSelect: () => unknown;
  compared?: boolean;
  onToggleCompare?: () => void;
}

const CATEGORY_LABELS: Record<'en' | 'vi', Record<string, string>> = {
  en: {
    SCOOTER: 'Scooter',
    UNDERBONE: 'Underbone',
    MANUAL: 'Manual clutch',
    ELECTRIC: 'Electric',
  },
  vi: {
    SCOOTER: 'Xe tay ga',
    UNDERBONE: 'Xe số',
    MANUAL: 'Côn tay',
    ELECTRIC: 'Xe điện',
  },
};

export const MotorbikeCard: FC<MotorbikeCardProps> = ({ model, onSelect, compared = false, onToggleCompare }) => {
  const services = useCustomerServices();
  const language = services.language;
  const en = language === 'en';

  const [imageFailed, setImageFailed] = useState(false);
  const [favoriteError, setFavoriteError] = useState(false);

  const favorites = useAsyncResource<string[]>(
    () => services.favorites.list(),
    [services]
  );
  const saved = favorites.data?.includes(model.id) ?? false;

  const price = new Intl.NumberFormat(en ? 'en-US' : 'vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(model.basePrice);

  const categoryLabel =
    CATEGORY_LABELS[en ? 'en' : 'vi'][model.category] ?? model.category;

  const toggle = async () => {
    try {
      await services.favorites.set(model.id, !saved);
      setFavoriteError(false);
      favorites.retry();
    } catch {
      setFavoriteError(true);
    }
  };

  if (imageFailed || !model.image) return null;

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      {/* Thumbnail & Badge */}
      <button
        onClick={onSelect}
        className="relative block aspect-[4/3] w-full bg-slate-100 text-left"
      >
        <img
          src={model.image}
          alt={model.name}
          loading="lazy"
          onError={() => setImageFailed(true)}
          className="h-full w-full object-cover"
        />

        <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-1 text-[10px] font-semibold text-slate-700">
          {categoryLabel}
        </span>
      </button>

      {onToggleCompare && (
        <div className="flex justify-end px-3 pt-2">
          <button
            type="button"
            onClick={onToggleCompare}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${compared ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600 hover:border-blue-300 hover:text-blue-700'}`}
          >
            <Scale className="size-3" />
            {compared ? (en ? 'Comparing' : 'Đang so sánh') : (en ? 'Compare' : 'So sánh')}
          </button>
        </div>
      )}

      {/* Card Details */}
      <div className="p-3">
        <div className="flex items-start justify-between gap-2">
          <button
            onClick={onSelect}
            className="line-clamp-2 text-left text-sm font-bold leading-5"
          >
            {en ? model.nameEn ?? model.name : model.name}
          </button>

          <button
            onClick={toggle}
            aria-label={
              saved
                ? en
                  ? 'Remove saved item'
                  : 'Bỏ yêu thích'
                : en
                  ? 'Save item'
                  : 'Lưu yêu thích'
            }
            className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-slate-100"
          >
            <Heart
              className={`size-4 ${
                saved ? 'fill-rose-500 text-rose-500' : 'text-slate-500'
              }`}
            />
          </button>
        </div>

        {favoriteError && (
          <p role="alert" className="mt-1 text-[10px] text-rose-700">
            {en
              ? 'Could not update saved items.'
              : 'Chưa thể cập nhật mục yêu thích.'}
          </p>
        )}

        <p className="mt-1 text-xs text-slate-500">
          {model.brand} · {model.year}
        </p>

        <p className="mt-1 text-xs font-medium text-slate-600">
          {en ? `${model.stockAvailable} available` : `Còn ${model.stockAvailable} xe`}
        </p>

        <div className="mt-3 flex items-center justify-between">
          <strong className="text-sm text-blue-800">{price}</strong>
          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
            <Star className="size-3 fill-amber-400 text-amber-400" />
            {model.rating.toFixed(1)}
          </span>
        </div>
      </div>
    </article>
  );
};
