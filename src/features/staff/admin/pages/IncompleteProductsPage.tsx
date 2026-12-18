import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { AlertTriangle, ArrowRight, RefreshCw } from 'lucide-react';
import { useApp } from '../../../../context/AppContext';
import { useStaffServices } from '../../../../services/staff/useStaffServices';
import type { IncompleteProduct } from '../../../../services/staff/contracts';
import { ImageWithFallback } from '../../../../components/ui/ImageWithFallback';

const SPEC_LABELS: Record<string, [string, string]> = {
  curbWeightKg: ['Khối lượng bản thân', 'Curb weight'],
  lengthMm: ['Chiều dài', 'Length'],
  widthMm: ['Chiều rộng', 'Width'],
  heightMm: ['Chiều cao', 'Height'],
  wheelbaseMm: ['Chiều dài cơ sở', 'Wheelbase'],
  seatHeightMm: ['Độ cao yên', 'Seat height'],
  groundClearanceMm: ['Khoảng sáng gầm', 'Ground clearance'],
  fuelTankL: ['Dung tích bình xăng', 'Fuel tank'],
  frontTire: ['Lốp trước', 'Front tire'],
  rearTire: ['Lốp sau', 'Rear tire'],
};

export const IncompleteProductsPage = () => {
  const services = useStaffServices();
  const { language } = useApp();
  const en = language === 'en';
  const navigate = useNavigate();
  const [products, setProducts] = useState<IncompleteProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setProducts(await services.products.incomplete());
    } catch {
      setError(en ? 'Could not load incomplete products.' : 'Không tải được danh sách xe thiếu thông tin.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [services]);

  return (
    <section className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
            {en ? 'Catalog quality' : 'Chất lượng dữ liệu catalog'}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {en ? 'Products missing specifications' : 'Sản phẩm thiếu thông tin cần cập nhật'}
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            {en
              ? 'Review missing technical fields and complete the product data.'
              : 'Danh sách xe còn thiếu thông số kỹ thuật để quản trị viên bổ sung.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RefreshCw className="size-4" aria-hidden="true" />
          {en ? 'Refresh' : 'Tải lại'}
        </button>
      </header>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {error}
        </div>
      )}

      {loading ? (
        <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          {en ? 'Loading…' : 'Đang tải…'}
        </p>
      ) : products.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          {en ? 'All products have their required specifications.' : 'Không có xe nào thiếu thông tin cần cập nhật.'}
        </p>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 px-5 py-3 text-sm font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
            {products.length} {en ? 'products need attention' : 'xe cần cập nhật'}
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {products.map((product) => (
              <article key={product.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
                <ImageWithFallback
                  src={product.image ?? ''}
                  alt={product.name}
                  className="size-16 shrink-0 rounded-xl bg-slate-100 dark:bg-slate-800"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-slate-900 dark:text-slate-100">{product.name}</h2>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {product.brand} · {product.year}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        product.isActive
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {product.isActive ? (en ? 'On sale' : 'Đang bán') : en ? 'Discontinued' : 'Ngưng bán'}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {product.missingSpecs.map((key) => (
                      <span
                        key={key}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                      >
                        <AlertTriangle className="size-3" aria-hidden="true" />
                        {SPEC_LABELS[key]?.[en ? 1 : 0] ?? key}
                      </span>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(`/staff/admin/products/${encodeURIComponent(product.id)}`)}
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white transition hover:bg-brand-800"
                >
                  {en ? 'Update' : 'Cập nhật'}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </button>
              </article>
            ))}
          </div>
        </div>
      )}

      <Link
        to="/staff/admin/products"
        className="inline-block text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300"
      >
        {en ? 'Back to vehicle data' : 'Quay lại dữ liệu xe'}
      </Link>
    </section>
  );
};
