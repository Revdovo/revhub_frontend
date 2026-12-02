import { useState } from 'react';
import { Link } from 'react-router';
import { Scale, X } from 'lucide-react';
import type { AppLanguage, MotorbikeModel } from '../../../types';
import { formatVnd } from '../../../utils/formatters';
import { calculateOnTheRoadPrice } from '../../../utils/calc';

interface CompareDrawerProps {
  models: MotorbikeModel[];
  language: AppLanguage;
  onRemove: (id: string) => void;
  onClear: () => void;
}

const formatSpec = (value: unknown, suffix = '', fallback = 'Chưa có dữ liệu kiểm chứng'): string => {
  if (value === undefined || value === null || value === '' || value === 0) return fallback;
  return `${value}${suffix}`;
};

export function CompareDrawer({ models, language, onRemove, onClear }: CompareDrawerProps) {
  const en = language === 'en';
  const [open, setOpen] = useState(false);
  const [province, setProvince] = useState('TP. Hồ Chí Minh');
  const fallback = en ? 'Unverified data' : 'Chưa có dữ liệu kiểm chứng';

  if (models.length === 0) return null;

  const rows: Array<{ label: string; values: string[] }> = [
    {
      label: en ? 'Listed price' : 'Giá niêm yết',
      values: models.map((m) => formatVnd(m.basePrice, language)),
    },
    {
      label: en ? `Est. on-the-road (${province})` : `Dự toán lăn bánh (${province})`,
      values: models.map((m) => formatVnd(calculateOnTheRoadPrice(m.basePrice, province, 'SELF').totalPrice, language)),
    },
    {
      label: en ? 'Brand' : 'Thương hiệu',
      values: models.map((m) => m.brand || fallback),
    },
    {
      label: en ? 'Engine (cc)' : 'Dung tích động cơ',
      values: models.map((m) => formatSpec(m.specs?.engineCc, ' cc', fallback)),
    },
    {
      label: en ? 'Seat height' : 'Chiều cao yên',
      values: models.map((m) => formatSpec(m.specs?.seatHeightMm, ' mm', fallback)),
    },
    {
      label: en ? 'Curb / wet weight' : 'Khối lượng bản thân',
      values: models.map((m) => formatSpec(m.specs?.curbWeightKg ?? m.specs?.wetWeightKg, ' kg', fallback)),
    },
    {
      label: en ? 'Fuel consumption' : 'Mức tiêu thụ nhiên liệu',
      values: models.map((m) => formatSpec(m.specs?.fuelConsumptionL100km, ' L/100km', fallback)),
    },
    {
      label: en ? 'Brake system' : 'Hệ thống phanh',
      values: models.map((m) => formatSpec(m.specs?.brakeType, '', fallback)),
    },
    {
      label: en ? 'Under-seat storage' : 'Dung tích cốp',
      values: models.map((m) => formatSpec(m.specs?.trunkVolumeL, ' L', fallback)),
    },
    {
      label: en ? 'Fuel tank' : 'Dung tích bình xăng',
      values: models.map((m) => formatSpec(m.specs?.fuelTankL, ' L', fallback)),
    },
    {
      label: en ? 'Max power' : 'Công suất tối đa',
      values: models.map((m) => formatSpec(m.specs?.maxPower, '', fallback)),
    },
  ];

  return (
    <>
      <div className="fixed inset-x-0 bottom-16 z-40 mx-auto max-w-4xl px-3 md:bottom-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-white/95 p-3 shadow-xl backdrop-blur dark:border-blue-900 dark:bg-slate-900/95">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 dark:text-blue-400">
              <Scale className="size-4" />
              {en ? `Compare (${models.length}/3)` : `So sánh (${models.length}/3)`}
            </span>
            {models.map((m) => (
              <span
                key={m.id}
                className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-800 dark:bg-slate-800 dark:text-slate-200"
              >
                {en ? m.nameEn ?? m.name : m.name}
                <button
                  type="button"
                  onClick={() => onRemove(m.id)}
                  aria-label={en ? `Remove ${m.name}` : `Bỏ ${m.name}`}
                  className="text-slate-400 hover:text-rose-600"
                >
                  <X className="size-3.5" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClear}
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              {en ? 'Clear' : 'Xóa hết'}
            </button>
            <button
              type="button"
              disabled={models.length < 2}
              onClick={() => setOpen(true)}
              className="rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {en ? 'Compare side-by-side' : 'So sánh đối đầu'}
            </button>
          </div>
        </div>
      </div>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={en ? 'Side-by-side comparison' : 'So sánh thông số đối đầu'}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-3 sm:p-6"
        >
          <div className="max-h-[90vh] w-full max-w-5xl overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-slate-900">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {en ? 'Head-to-head specification comparison' : 'So sánh thông số đối đầu'}
                </h2>
                <p className="text-xs text-slate-500">
                  {en ? 'Highlighted rows indicate differences across selected models.' : 'Các dòng nổi bật thể hiện sự khác biệt giữa các mẫu xe.'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label={en ? 'Registration province' : 'Tỉnh/thành đăng ký'}
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="TP. Hồ Chí Minh">TP. Hồ Chí Minh (Khu vực I - 5%)</option>
                  <option value="Hà Nội">Hà Nội (Khu vực I - 5%)</option>
                  <option value="Đà Nẵng">Đà Nẵng (2%)</option>
                  <option value="Tỉnh/thành khác">Tỉnh/thành khác (2%)</option>
                </select>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={en ? 'Close comparison' : 'Đóng so sánh'}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="size-5" />
                </button>
              </div>
            </header>

            <div className="max-h-[72vh] overflow-auto p-4 sm:p-5">
              <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800">
                    <th className="w-44 py-3 pr-3 text-xs font-semibold uppercase text-slate-400">
                      {en ? 'Specification' : 'Thông số'}
                    </th>
                    {models.map((m) => (
                      <th key={m.id} className="px-3 py-3 align-top">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            to={`/products/${m.id}`}
                            onClick={() => setOpen(false)}
                            className="font-bold text-slate-900 hover:text-blue-700 dark:text-white"
                          >
                            {en ? m.nameEn ?? m.name : m.name}
                          </Link>
                          <button
                            type="button"
                            onClick={() => onRemove(m.id)}
                            className="text-slate-400 hover:text-rose-600"
                            aria-label={en ? `Remove ${m.name}` : `Bỏ ${m.name}`}
                          >
                            <X className="size-4" />
                          </button>
                        </div>
                        {m.image && (
                          <img src={m.image} alt={m.name} className="mt-2 h-24 w-full rounded-xl object-cover" />
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.map((row) => {
                    const hasDiff = new Set(row.values).size > 1;
                    return (
                      <tr key={row.label} className={hasDiff ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''}>
                        <td className="py-2.5 pr-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
                          {row.label}
                        </td>
                        {row.values.map((val, idx) => (
                          <td
                            key={`${row.label}-${models[idx].id}`}
                            className={`px-3 py-2.5 text-xs ${val === fallback ? 'italic text-slate-400' : 'font-medium text-slate-900 dark:text-slate-100'}`}
                          >
                            {val}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
