import { useState } from 'react';
import type { FC } from 'react';
import { Check, Heart, Plus, Star } from 'lucide-react';

import type { MotorbikeModel } from '../../../types';
import { useAsyncResource } from '../../../hooks/useAsyncResource';
import { useCustomerServices } from '../../../services/customer/useCustomerServices';
import { ImageWithFallback } from '../../../components/ui/ImageWithFallback';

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

  return (
    <article
      className={`group overflow-hidden rounded-2xl border bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:bg-slate-900 ${
        compared
          ? 'border-brand-700 ring-2 ring-brand-700/15 dark:border-brand-400 dark:ring-brand-400/20'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      {/* Thumbnail & Badges */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
        <button
          type="button"
          onClick={onSelect}
          className="block h-full w-full text-left focus:outline-none"
        >
          <ImageWithFallback
            src={model.image ?? ''}
            alt={model.name}
            className="h-full w-full transition-transform duration-300 group-hover:scale-[1.02]"
          />

          <span className="absolute left-2 top-2 rounded-lg bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-slate-700 shadow-xs backdrop-blur-xs dark:bg-slate-900/90 dark:text-slate-200 sm:left-2.5 sm:top-2.5 sm:px-2.5 sm:py-1 sm:text-[11px]">
            {categoryLabel}
          </span>
        </button>

        {onToggleCompare && (
          <button
            type="button"
            onClick={onToggleCompare}
            aria-pressed={compared}
            className={`absolute right-2 top-2 inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-semibold shadow-xs backdrop-blur-xs transition sm:right-2.5 sm:top-2.5 sm:px-2.5 sm:py-1 sm:text-[11px] ${
              compared
                ? 'border-brand-700 bg-brand-700 text-white dark:border-brand-500 dark:bg-brand-500 dark:text-slate-950'
                : 'border-slate-200/90 bg-white/95 text-slate-700 hover:border-brand-400 hover:text-brand-700 dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-200 dark:hover:border-brand-400 dark:hover:text-brand-300'
            }`}
          >
            {compared ? (
              <Check className="size-3" aria-hidden="true" />
            ) : (
              <Plus className="size-3" aria-hidden="true" />
            )}
            {compared ? (en ? 'Comparing' : 'Đang so sánh') : (en ? 'Compare' : 'So sánh')}
          </button>
        )}
      </div>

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
            className="grid size-9 shrink-0 place-items-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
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

        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {model.brand} · {model.year}
        </p>

        <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
          {en ? `${model.stockAvailable} available` : `Còn ${model.stockAvailable} xe`}
        </p>

        <div className="mt-3 flex items-center justify-between">
          <strong className="text-sm font-bold tabular-nums text-brand-700 dark:text-brand-300">{price}</strong>
          <span className="inline-flex items-center gap-1 text-xs tabular-nums text-slate-500 dark:text-slate-400">
            <Star className="size-3 fill-amber-400 text-amber-400" />
            {model.rating.toFixed(1)}
          </span>
        </div>
      </div>
    </article>
  );
};
