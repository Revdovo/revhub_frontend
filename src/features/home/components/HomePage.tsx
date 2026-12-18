import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { ArrowRight, Search } from 'lucide-react';

import { useApp } from '../../../context/AppContext';
import { useCustomerServices } from '../../../services/customer/useCustomerServices';
import { useAsyncResource } from '../../../hooks/useAsyncResource';
import { MotorbikeCard } from '../../catalog/components/MotorbikeCard';
import type { MotorbikeModel } from '../../../types';

const QUICK_CATEGORIES = [
  { key: 'SCOOTER', vi: 'Xe tay ga', en: 'Scooter' },
  { key: 'UNDERBONE', vi: 'Xe số', en: 'Underbone' },
  { key: 'MANUAL', vi: 'Côn tay', en: 'Manual clutch' },
  { key: 'ELECTRIC', vi: 'Xe điện', en: 'Electric' },
] as const;

export const HomePage = () => {
  const { language } = useApp();
  const en = language === 'en';
  const services = useCustomerServices();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');

  const resource = useAsyncResource<MotorbikeModel[]>(
    () => services.catalog.list({ pageSize: 8 }),
    [services]
  );

  const models = resource.data ?? [];
  const featuredModels = models.filter((model) => model.isBestSeller || model.isNewArrival);
  const popularModels = (featuredModels.length ? featuredModels : models).slice(0, 8);

  const handleSearchSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const searchParam = query ? `?q=${encodeURIComponent(query)}` : '';
    navigate(`/catalog${searchParam}`);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 sm:px-6 lg:px-8">
      {/* Hero Banner */}
      <section className="relative mt-5 overflow-hidden rounded-3xl bg-gradient-to-br from-brand-950 via-brand-800 to-brand-600 px-5 py-9 text-white shadow-lg sm:px-10 sm:py-14">
        <p className="text-xs font-bold uppercase tracking-[.2em] text-brand-200">
          RevHub {en ? 'Showroom' : 'Showroom xe máy'}
        </p>

        <h1 className="mt-3 max-w-2xl text-3xl font-bold tracking-tight sm:text-5xl">
          {en
            ? 'Find the ride that fits your everyday.'
            : 'Khám phá chiếc xe cho hành trình mỗi ngày.'}
        </h1>

        <p className="mt-3 max-w-xl text-sm text-brand-100">
          {en
            ? 'Compare models, explore details and place a demo reservation.'
            : 'So sánh mẫu xe, xem thông tin rõ ràng và đặt chỗ trải nghiệm.'}
        </p>

        {/* Search Form */}
        <form
          onSubmit={handleSearchSubmit}
          className="mt-6 flex max-w-xl items-center rounded-2xl bg-white p-1.5 text-slate-900 shadow-md dark:bg-slate-900 dark:text-slate-100"
        >
          <Search className="ml-2.5 size-4 shrink-0 text-slate-400" aria-hidden="true" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={en ? 'Search a model or brand' : 'Tìm mẫu xe hoặc thương hiệu'}
            className="h-10 min-w-0 flex-1 bg-transparent px-2.5 text-sm outline-none"
          />
          <button
            type="submit"
            className="h-10 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white transition hover:bg-brand-800"
          >
            {en ? 'Search' : 'Tìm xe'}
          </button>
        </form>

        {/* Quick Category Chips */}
        <div className="mt-5 flex flex-wrap gap-2">
          {QUICK_CATEGORIES.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => navigate(`/catalog?category=${cat.key}`)}
              className="rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-xs transition hover:bg-white/20"
            >
              {en ? cat.en : cat.vi}
            </button>
          ))}
        </div>
      </section>

      <section className="py-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-brand-700 dark:text-brand-300">
              {en ? 'Popular picks' : 'Được quan tâm'}
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
              {en ? 'Popular motorcycles' : 'Mẫu xe nổi bật'}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => navigate('/catalog')}
            className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300"
          >
            {en ? 'View catalog' : 'Xem danh mục'}
            <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </div>

        {resource.status === 'loading' && (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-busy="true">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="aspect-[4/3] animate-pulse bg-slate-200 dark:bg-slate-800" />
                <div className="space-y-2 p-3">
                  <div className="h-4 w-3/4 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-4 w-1/2 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                </div>
              </div>
            ))}
          </div>
        )}

        {resource.status === 'error' && (
          <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center dark:border-rose-900 dark:bg-rose-950/40">
            <button
              type="button"
              onClick={resource.retry}
              className="text-sm font-semibold text-rose-700 underline dark:text-rose-300"
            >
              {en ? 'Could not load. Retry' : 'Tải lỗi. Thử lại'}
            </button>
          </div>
        )}

        {resource.status === 'success' && (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {popularModels.map((model) => (
              <MotorbikeCard
                key={model.id}
                model={model}
                onSelect={() => navigate(`/products/${model.id}`)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
