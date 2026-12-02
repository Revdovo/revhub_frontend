import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { ArrowRight, Search } from 'lucide-react';

import { useApp } from '../../../context/AppContext';
import { useCustomerServices } from '../../../services/customer/useCustomerServices';
import { useAsyncResource } from '../../../hooks/useAsyncResource';
import { MotorbikeCard } from '../../catalog/components/MotorbikeCard';
import type { MotorbikeModel } from '../../../types';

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
      <section className="relative mt-5 overflow-hidden rounded-3xl bg-gradient-to-br from-blue-950 via-blue-800 to-sky-600 px-5 py-9 text-white sm:px-10 sm:py-14">
        <p className="text-xs font-bold uppercase tracking-[.2em] text-sky-200">
          RevHub {en ? 'Showroom' : 'Showroom xe máy'}
        </p>

        <h1 className="mt-3 max-w-2xl text-3xl font-bold tracking-tight sm:text-5xl">
          {en
            ? 'Find the ride that fits your everyday.'
            : 'Khám phá chiếc xe cho hành trình mỗi ngày.'}
        </h1>

        <p className="mt-3 max-w-xl text-sm text-blue-100">
          {en
            ? 'Compare models, check on-the-road costs, and reserve your exact VIN online.'
            : 'So sánh mẫu xe, dự toán chi phí lăn bánh và đặt cọc giữ đúng số khung VIN trực tuyến.'}
        </p>

        {/* Search Form */}
        <form
          onSubmit={handleSearchSubmit}
          className="mt-6 flex max-w-xl rounded-xl bg-white p-1.5 text-slate-900"
        >
          <Search className="ml-2 mt-2.5 size-4 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              en ? 'Search a model or brand' : 'Tìm mẫu xe hoặc thương hiệu'
            }
            className="h-9 min-w-0 flex-1 px-2 text-sm outline-none"
          />
          <button
            type="submit"
            className="rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white"
          >
            {en ? 'Search' : 'Tìm xe'}
          </button>
        </form>
      </section>

      <section className="py-7">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-blue-700">
              {en ? 'Popular picks' : 'Được quan tâm'}
            </p>
            <h2 className="mt-1 text-xl font-bold">
              {en ? 'Popular motorcycles' : 'Mẫu xe nổi bật'}
            </h2>
          </div>

          <button
            onClick={() => navigate('/catalog')}
            className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700"
          >
            {en ? 'View catalog' : 'Xem danh mục'}
            <ArrowRight className="size-4" />
          </button>
        </div>

        {resource.status === 'loading' && (
          <p className="py-8 text-sm text-slate-500">
            {en ? 'Loading…' : 'Đang tải…'}
          </p>
        )}

        {resource.status === 'error' && (
          <button
            onClick={resource.retry}
            className="py-8 text-sm text-blue-700"
          >
            {en ? 'Could not load. Retry' : 'Tải lỗi. Thử lại'}
          </button>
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
