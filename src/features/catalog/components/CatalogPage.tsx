import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Search } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import type { MotorbikeModel } from '../../../types';
import { useCustomerServices } from '../../../services/customer/useCustomerServices';
import { useAsyncResource } from '../../../hooks/useAsyncResource';
import { MotorbikeCard } from './MotorbikeCard';
import { CompareDrawer } from './CompareDrawer';

export const CatalogPage = () => {
  const { language } = useApp();
  const en = language === 'en';
  const services = useCustomerServices();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [compareModels, setCompareModels] = useState<MotorbikeModel[]>([]);
  const [searchInput, setSearchInput] = useState(() => params.get('q') ?? '');
  const sort = params.get('sort') ?? '';

  useEffect(() => {
    const paramQ = params.get('q') ?? '';
    setSearchInput((prev) => (prev === paramQ ? prev : paramQ));
  }, [params]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const currentQ = params.get('q') ?? '';
      if (searchInput === currentQ) return;
      const next = new URLSearchParams(params);
      searchInput.trim() ? next.set('q', searchInput) : next.delete('q');
      setParams(next, { replace: true });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput, params, setParams]);

  const toggleCompare = (model: MotorbikeModel) => {
    setCompareModels((prev) => {
      if (prev.some((item) => item.id === model.id)) return prev.filter((item) => item.id !== model.id);
      if (prev.length >= 3) return [...prev.slice(1), model];
      return [...prev, model];
    });
  };

  type CatalogFilters = NonNullable<Parameters<typeof services.catalog.list>[0]>;

  const filters = useMemo<CatalogFilters>(
    () => ({
      query: params.get('q') || undefined,
      brand: (params.get('brand') as CatalogFilters['brand']) || undefined,
      category: (params.get('category') as CatalogFilters['category']) || undefined,
      minListedPrice: Number(params.get('min')) || undefined,
      maxListedPrice: Number(params.get('max')) || undefined,
    }),
    [params]
  );

  const filterKey = JSON.stringify(filters);
  const resource = useAsyncResource<MotorbikeModel[]>(
    () => services.catalog.list(filters),
    [services, filterKey]
  );

  const sortedModels = useMemo(() => {
    const items = resource.data ?? [];
    if (sort === 'price_asc') return [...items].sort((a, b) => a.basePrice - b.basePrice);
    if (sort === 'price_desc') return [...items].sort((a, b) => b.basePrice - a.basePrice);
    return items;
  }, [resource.data, sort]);

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    value ? next.set(key, value) : next.delete(key);
    setParams(next);
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-6 pb-28 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.18em] text-brand-700 dark:text-brand-300">
            RevHub / {en ? 'Shop' : 'Mua sắm'}
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">
            {en ? 'Find your next ride' : 'Tìm chiếc xe phù hợp với bạn'}
          </h1>
          <p className="mt-2 max-w-xl text-sm text-slate-600">
            {en
              ? 'Browse official showroom inventory by model, category, and listed price.'
              : 'Khám phá xe theo mẫu, phân khúc và giá niêm yết.'}
          </p>
        </div>
        <div className="relative w-full sm:max-w-sm">
          <Search className="absolute left-3 top-3 size-4 text-slate-400" />
          <input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={en ? 'Search models or brands' : 'Tìm mẫu xe hoặc thương hiệu'}
            className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-900 outline-none focus:border-brand-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-6">
        <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {en ? 'Category' : 'Phân khúc'}
          <select
            value={params.get('category') ?? ''}
            onChange={(e) => update('category', e.target.value)}
            className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2 text-sm text-slate-800 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="">{en ? 'All categories' : 'Tất cả'}</option>
            {(['SCOOTER', 'UNDERBONE', 'MANUAL', 'ELECTRIC'] as const).map((x) => (
              <option key={x} value={x}>
                {en
                  ? {
                      SCOOTER: 'Scooter',
                      UNDERBONE: 'Underbone',
                      MANUAL: 'Manual clutch',
                      ELECTRIC: 'Electric',
                    }[x]
                  : {
                      SCOOTER: 'Xe tay ga',
                      UNDERBONE: 'Xe số',
                      MANUAL: 'Côn tay',
                      ELECTRIC: 'Xe điện',
                    }[x]}
              </option>
            ))}
          </select>
        </label>

        <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {en ? 'Brand' : 'Thương hiệu'}
          <select
            value={params.get('brand') ?? ''}
            onChange={(e) => update('brand', e.target.value)}
            className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2 text-sm text-slate-800 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="">{en ? 'All brands' : 'Tất cả'}</option>
            {[
              'Honda', 'Yamaha', 'Suzuki', 'Vespa', 'VinFast', 'SYM', 'Piaggio',
              'Kawasaki', 'BMW Motorrad', 'Triumph', 'Royal Enfield', 'Ducati',
              'Harley-Davidson', 'CFMoto', 'YADEA', 'Dat Bike', 'Selex',
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>

        <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {en ? 'Listed price from' : 'Giá niêm yết từ'}
          <select
            value={params.get('min') ?? ''}
            onChange={(e) => update('min', e.target.value)}
            className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2 text-sm text-slate-800 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="">{en ? 'Any min' : 'Mọi mức thấp'}</option>
            <option value="20000000">20.000.000 ₫</option>
            <option value="35000000">35.000.000 ₫</option>
            <option value="60000000">60.000.000 ₫</option>
          </select>
        </label>

        <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {en ? 'Listed price up to' : 'Giá niêm yết đến'}
          <select
            value={params.get('max') ?? ''}
            onChange={(e) => update('max', e.target.value)}
            className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2 text-sm text-slate-800 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="">{en ? 'Any price' : 'Mọi mức giá'}</option>
            <option value="35000000">35.000.000 ₫</option>
            <option value="60000000">60.000.000 ₫</option>
            <option value="100000000">100.000.000 ₫</option>
          </select>
        </label>

        <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {en ? 'Sort by' : 'Sắp xếp'}
          <select
            aria-label={en ? 'Sort by' : 'Sắp xếp'}
            value={sort}
            onChange={(e) => update('sort', e.target.value)}
            className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2 text-sm text-slate-800 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="">{en ? 'Default' : 'Mặc định'}</option>
            <option value="price_asc">{en ? 'Price: Low to High' : 'Giá tăng dần'}</option>
            <option value="price_desc">{en ? 'Price: High to Low' : 'Giá giảm dần'}</option>
          </select>
        </label>

        <button
          type="button"
          onClick={() => setParams({})}
          className="mt-auto h-10 rounded-xl bg-slate-100 text-sm font-semibold text-slate-700 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          {en ? 'Reset filters' : 'Xóa bộ lọc'}
        </button>
      </div>

      {resource.status === 'loading' && (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-busy="true">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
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
        <div className="py-12 text-center">
          <p>{en ? 'Could not load vehicles.' : 'Chưa tải được danh mục xe.'}</p>
          <button type="button" onClick={resource.retry} className="mt-3 font-semibold text-brand-700 underline dark:text-brand-300">
            {en ? 'Try again' : 'Thử lại'}
          </button>
        </div>
      )}

      {resource.status === 'success' &&
        (sortedModels.length ? (
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {sortedModels.map((model) => (
              <MotorbikeCard
                key={model.id}
                model={model}
                onSelect={() => navigate(`/products/${model.id}`)}
                compared={compareModels.some((item) => item.id === model.id)}
                onToggleCompare={() => toggleCompare(model)}
              />
            ))}
          </div>
        ) : (
          <div className="mt-10 rounded-2xl border border-slate-200 bg-white shadow-xs p-10 text-center dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-semibold">
              {en ? 'No vehicles found' : 'Không tìm thấy xe phù hợp'}
            </h2>
            <button
              onClick={() => setParams({})}
              className="mt-3 text-sm font-semibold text-brand-700 dark:text-brand-300"
            >
              {en ? 'Clear filters' : 'Xóa bộ lọc'}
            </button>
          </div>
        ))}
      <CompareDrawer
        models={compareModels}
        language={language}
        onRemove={(id) => setCompareModels((prev) => prev.filter((item) => item.id !== id))}
        onClear={() => setCompareModels([])}
      />
    </section>
  );
};
