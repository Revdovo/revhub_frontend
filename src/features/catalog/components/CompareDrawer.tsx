import { useEffect, useState } from 'react';
import { ArrowUpRight, Star, X } from 'lucide-react';

import type { AppLanguage, MotorbikeModel } from '../../../types';
import { calculateOnTheRoadPrice } from '../../../utils/calc';
import { formatVnd } from '../../../utils/formatters';
import {
  extractDimensionsSpec,
  extractFuelTankSpec,
  extractGroundClearanceSpec,
  extractSeatHeightSpec,
  extractVerifiedSource,
  extractWeightSpec,
  extractWheelbaseSpec,
  formatCategoryName,
  type VerifiedSpecSource,
} from '../../../utils/vehicleSpecs';
import { ImageWithFallback } from '../../../components/ui/ImageWithFallback';

interface CompareDrawerProps {
  models: MotorbikeModel[];
  language: AppLanguage;
  onRemove: (id: string) => void;
  onClear: () => void;
}

interface CellData {
  display: string;
  numeric?: number | null;
  isMissing?: boolean;
  isNaElectric?: boolean;
  source?: VerifiedSpecSource | null;
}

interface CompareRowDef {
  id: string;
  label: string;
  bestDirection?: 'min' | 'max';
  bestLabel?: string;
  alwaysShow?: boolean;
  highlightRow?: boolean;
  showBar?: boolean;
  cells: CellData[];
}

interface CompareSectionDef {
  id: string;
  title: string;
  rows: CompareRowDef[];
}

const COMPARE_PROVINCES = [
  'TP. Hồ Chí Minh',
  'Hà Nội',
  'Đà Nẵng',
  'Cần Thơ',
  'Bình Dương',
] as const;

const getRowBarStats = (row: CompareRowDef): { rowMax: number } | null => {
  if (!row.showBar) return null;
  const validNums: number[] = [];
  for (const cell of row.cells) {
    if (cell.numeric != null && Number.isFinite(cell.numeric) && cell.numeric > 0 && !cell.isMissing) {
      validNums.push(cell.numeric);
    }
  }
  if (validNums.length < 2) return null;
  const minVal = Math.min(...validNums);
  const maxVal = Math.max(...validNums);
  if (minVal === maxVal || maxVal <= 0) return null;
  return { rowMax: maxVal };
};

/** Bottom comparison dock and side-by-side specification modal aligned with RevHub's UI. */
export function CompareDrawer({ models, language, onRemove, onClear }: CompareDrawerProps) {
  const [open, setOpen] = useState(false);
  const [province, setProvince] = useState<string>('TP. Hồ Chí Minh');
  const [paperworkPackage, setPaperworkPackage] = useState<'FULL' | 'SELF'>('FULL');
  const [diffOnly, setDiffOnly] = useState(false);
  const en = language === 'en';

  useEffect(() => {
    if (models.length < 2 && open) {
      setOpen(false);
    }
  }, [models.length, open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  if (models.length === 0) return null;

  const unverifiedText = en ? 'Unverified data' : 'Chưa kiểm chứng';
  const naElectricText = en ? 'N/A (Electric)' : 'Không áp dụng (Xe điện)';

  const otrByModelId = new Map(
    models.map((m) => [m.id, calculateOnTheRoadPrice(m.basePrice, province, paperworkPackage)]),
  );

  const sections: CompareSectionDef[] = [
    {
      id: 'pricing',
      title: en ? 'Pricing & On-the-Road Estimate' : 'Giá bán & Chi phí lăn bánh',
      rows: [
        {
          id: 'listed-price',
          label: en ? 'Listed price' : 'Giá niêm yết',
          alwaysShow: true,
          showBar: true,
          bestDirection: 'min',
          bestLabel: en ? 'Lowest' : 'Thấp nhất',
          cells: models.map((m) => ({
            display: formatVnd(m.basePrice, language),
            numeric: m.basePrice,
          })),
        },
        {
          id: 'reg-plate-fees',
          label: en ? 'Registration & plate fees' : 'Thuế trước bạ & Biển số',
          alwaysShow: true,
          cells: models.map((m) => {
            const otr = otrByModelId.get(m.id)!;
            const taxes = otr.registrationFee + otr.licensePlateFee;
            return {
              display: formatVnd(taxes, language),
              numeric: taxes,
            };
          }),
        },
        {
          id: 'estimated-otr',
          label: en ? 'Estimated on-the-road' : 'Giá lăn bánh tạm tính',
          alwaysShow: true,
          highlightRow: true,
          showBar: true,
          bestDirection: 'min',
          bestLabel: en ? 'Best value' : 'Lăn bánh thấp nhất',
          cells: models.map((m) => {
            const otr = otrByModelId.get(m.id)!;
            return {
              display: formatVnd(otr.totalPrice, language),
              numeric: otr.totalPrice,
            };
          }),
        },
      ],
    },
    {
      id: 'dimensions',
      title: en ? 'Dimensions & Ergonomics' : 'Kích thước & Công thái học',
      rows: [
        {
          id: 'seat-height',
          label: en ? 'Seat height' : 'Độ cao yên',
          showBar: true,
          bestDirection: 'min',
          bestLabel: en ? 'Lowest seat' : 'Yên thấp nhất',
          cells: models.map((m) => {
            const extracted = extractSeatHeightSpec(m.specs);
            return extracted
              ? { display: extracted.label, numeric: extracted.min }
              : { display: unverifiedText, numeric: null, isMissing: true };
          }),
        },
        {
          id: 'weight',
          label: en ? 'Curb / Body weight' : 'Khối lượng bản thân',
          showBar: true,
          bestDirection: 'min',
          bestLabel: en ? 'Lightest' : 'Nhẹ nhất',
          cells: models.map((m) => {
            const extracted = extractWeightSpec(m.specs, language);
            return extracted
              ? { display: extracted.label, numeric: extracted.min }
              : { display: unverifiedText, numeric: null, isMissing: true };
          }),
        },
        {
          id: 'dimensions-lwh',
          label: en ? 'Dimensions (L × W × H)' : 'Dài × Rộng × Cao',
          cells: models.map((m) => {
            const extracted = extractDimensionsSpec(m.specs);
            return extracted
              ? { display: extracted }
              : { display: unverifiedText, isMissing: true };
          }),
        },
        {
          id: 'wheelbase',
          label: en ? 'Wheelbase' : 'Khoảng cách trục bánh xe',
          cells: models.map((m) => {
            const extracted = extractWheelbaseSpec(m.specs);
            return extracted
              ? { display: extracted.label, numeric: extracted.min }
              : { display: unverifiedText, numeric: null, isMissing: true };
          }),
        },
        {
          id: 'ground-clearance',
          label: en ? 'Ground clearance' : 'Khoảng sáng gầm xe',
          showBar: true,
          bestDirection: 'max',
          bestLabel: en ? 'Highest' : 'Gầm cao nhất',
          cells: models.map((m) => {
            const extracted = extractGroundClearanceSpec(m.specs);
            return extracted
              ? { display: extracted.label, numeric: extracted.max }
              : { display: unverifiedText, numeric: null, isMissing: true };
          }),
        },
      ],
    },
    {
      id: 'running-gear',
      title: en ? 'Tires, Fuel & Verified Source' : 'Lốp xe, Bình xăng & Nguồn thông số',
      rows: [
        {
          id: 'front-tire',
          label: en ? 'Front tire' : 'Lốp trước',
          cells: models.map((m) => {
            const val = m.specs?.frontTire?.trim();
            return val ? { display: val } : { display: unverifiedText, isMissing: true };
          }),
        },
        {
          id: 'rear-tire',
          label: en ? 'Rear tire' : 'Lốp sau',
          cells: models.map((m) => {
            const val = m.specs?.rearTire?.trim();
            return val ? { display: val } : { display: unverifiedText, isMissing: true };
          }),
        },
        {
          id: 'fuel-tank',
          label: en ? 'Fuel tank' : 'Dung tích bình xăng',
          showBar: true,
          bestDirection: 'max',
          bestLabel: en ? 'Largest' : 'Bình lớn nhất',
          cells: models.map((m) => {
            const extracted = extractFuelTankSpec(m.specs, m.category);
            if (extracted) {
              return { display: extracted.label, numeric: extracted.max };
            }
            if (m.category === 'ELECTRIC') {
              return { display: naElectricText, numeric: null, isMissing: true, isNaElectric: true };
            }
            return { display: unverifiedText, numeric: null, isMissing: true };
          }),
        },
        {
          id: 'spec-source',
          label: en ? 'Verified source' : 'Nguồn kiểm chứng',
          cells: models.map((m) => {
            const src = extractVerifiedSource(m.specs);
            if (!src) return { display: unverifiedText, isMissing: true };
            const label = src.name || src.url || src.checkedAt || unverifiedText;
            return { display: label, source: src };
          }),
        },
      ],
    },
    {
      id: 'powertrain',
      title: en ? 'Powertrain & Convenience' : 'Động cơ & Tiện ích',
      rows: [
        {
          id: 'displacement',
          label: en ? 'Displacement' : 'Dung tích xi-lanh',
          cells: models.map((m) => {
            if (m.specs?.engineCc != null && Number.isFinite(m.specs.engineCc)) {
              return { display: `${m.specs.engineCc} cc`, numeric: m.specs.engineCc };
            }
            if (m.category === 'ELECTRIC') {
              return { display: naElectricText, numeric: null, isMissing: true, isNaElectric: true };
            }
            return { display: unverifiedText, numeric: null, isMissing: true };
          }),
        },
        {
          id: 'max-power',
          label: en ? 'Max power' : 'Công suất tối đa',
          cells: models.map((m) => {
            const val = m.specs?.maxPower?.trim();
            return val ? { display: val } : { display: unverifiedText, isMissing: true };
          }),
        },
        {
          id: 'fuel-consumption',
          label: en ? 'Fuel consumption' : 'Mức tiêu hao nhiên liệu',
          showBar: true,
          bestDirection: 'min',
          bestLabel: en ? 'Most frugal' : 'Tiết kiệm nhất',
          cells: models.map((m) => {
            if (m.specs?.fuelConsumptionL100km != null && Number.isFinite(m.specs.fuelConsumptionL100km)) {
              return {
                display: `${m.specs.fuelConsumptionL100km} L/100km`,
                numeric: m.specs.fuelConsumptionL100km,
              };
            }
            if (m.category === 'ELECTRIC') {
              return { display: naElectricText, numeric: null, isMissing: true, isNaElectric: true };
            }
            return { display: unverifiedText, numeric: null, isMissing: true };
          }),
        },
        {
          id: 'brake-system',
          label: en ? 'Brake system' : 'Hệ thống phanh',
          cells: models.map((m) => {
            const val = m.specs?.brakeType?.trim();
            return val ? { display: val } : { display: unverifiedText, isMissing: true };
          }),
        },
        {
          id: 'trunk-volume',
          label: en ? 'Under-seat storage' : 'Dung tích cốp',
          showBar: true,
          bestDirection: 'max',
          bestLabel: en ? 'Largest' : 'Rộng nhất',
          cells: models.map((m) =>
            m.specs?.trunkVolumeL != null && Number.isFinite(m.specs.trunkVolumeL)
              ? { display: `${m.specs.trunkVolumeL} L`, numeric: m.specs.trunkVolumeL }
              : { display: unverifiedText, numeric: null, isMissing: true },
          ),
        },
      ],
    },
  ];

  const visibleSections = sections
    .map((section) => ({
      ...section,
      rows: section.rows.filter((row) => {
        const hasAnyVerified = row.alwaysShow || row.cells.some((c) => !c.isMissing);
        if (!hasAnyVerified) return false;
        if (!diffOnly) return true;
        return new Set(row.cells.map((c) => c.display)).size > 1;
      }),
    }))
    .filter((section) => section.rows.length > 0);

  const totalVisibleRows = visibleSections.reduce((sum, s) => sum + s.rows.length, 0);

  const getBestIndices = (row: CompareRowDef): Set<number> => {
    const winners = new Set<number>();
    if (!row.bestDirection) return winners;
    const numericEntries: Array<{ index: number; num: number }> = [];
    row.cells.forEach((cell, index) => {
      if (cell.numeric != null && Number.isFinite(cell.numeric) && !cell.isMissing) {
        numericEntries.push({ index, num: cell.numeric });
      }
    });
    if (numericEntries.length < 2) return winners;
    const nums = numericEntries.map((e) => e.num);
    const minVal = Math.min(...nums);
    const maxVal = Math.max(...nums);
    if (minVal === maxVal) return winners;
    const target = row.bestDirection === 'min' ? minVal : maxVal;
    for (const entry of numericEntries) {
      if (entry.num === target) winners.add(entry.index);
    }
    return winners;
  };

  const getDisplayName = (model: MotorbikeModel) =>
    en ? model.nameEn ?? model.name : model.name;

  return (
    <>
      {/* Centered Bottom Dock (clears mobile BottomNav & bottom-right ChatWidget) */}
      {!open && (
        <aside
          aria-label={en ? 'Vehicle comparison dock' : 'Thanh so sánh xe'}
          className="fixed bottom-20 left-3 right-20 z-40 md:bottom-6 md:left-1/2 md:right-auto md:w-[min(46rem,calc(100vw-11rem))] md:-translate-x-1/2"
        >
          <div className="rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-xl backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {en ? `Compare (${models.length}/3)` : `So sánh (${models.length}/3)`}
                </span>

                <div className="flex items-center gap-1" aria-hidden="true">
                  {[0, 1, 2].map((idx) => (
                    <span
                      key={idx}
                      className={`h-1 w-4 rounded-full transition-colors ${
                        idx < models.length
                          ? 'bg-brand-700 dark:bg-brand-400'
                          : 'bg-slate-200 dark:bg-slate-800'
                      }`}
                    />
                  ))}
                </div>

                {models.length < 2 && (
                  <span className="hidden text-xs font-normal text-slate-500 dark:text-slate-400 sm:inline">
                    {en ? '· Pick 1 more model' : '· Chọn thêm 1 xe'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClear}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                >
                  {en ? 'Clear all' : 'Xóa hết'}
                </button>
                <button
                  type="button"
                  disabled={models.length < 2}
                  onClick={() => setOpen(true)}
                  aria-label={en ? 'Compare side-by-side' : 'So sánh đối đầu'}
                  className="rounded-xl bg-brand-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-brand-600 dark:hover:bg-brand-500"
                >
                  {en ? 'Compare side-by-side' : 'So sánh'}
                </button>
              </div>
            </div>

            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {[0, 1, 2].map((slotIndex) => {
                const model = models[slotIndex];
                if (!model) {
                  return (
                    <div
                      key={`empty-slot-${slotIndex}`}
                      className="hidden items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-800/30 dark:text-slate-500 sm:flex"
                    >
                      {en ? '+ Pick model' : '+ Chọn thêm xe'}
                    </div>
                  );
                }

                const displayName = getDisplayName(model);
                return (
                  <div
                    key={model.id}
                    className="flex items-center gap-2.5 rounded-xl border border-slate-100 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-800/60"
                  >
                    <ImageWithFallback
                      src={model.image ?? ''}
                      alt={displayName}
                      className="h-10 w-14 shrink-0 rounded-lg bg-slate-200 object-cover dark:bg-slate-700"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                        {displayName}
                      </p>
                      <p className="truncate text-[11px] font-semibold tabular-nums text-brand-700 dark:text-brand-300">
                        {formatVnd(model.basePrice, language)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemove(model.id)}
                      aria-label={en ? `Remove ${displayName}` : `Bỏ ${displayName}`}
                      className="grid size-6 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      )}

      {/* Side-by-Side Comparison Modal */}
      {open && models.length >= 2 && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-2 backdrop-blur-xs sm:p-5"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={en ? 'Compare motorbikes' : 'So sánh xe máy'}
            className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            {/* Clean Native Surface Header */}
            <header className="border-b border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900 sm:px-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[.16em] text-brand-700 dark:text-brand-300">
                    RevHub / {en ? 'Comparison' : 'So sánh'}
                  </p>
                  <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
                    {en
                      ? `Side-by-Side Comparison (${models.length})`
                      : `So sánh chi tiết (${models.length} mẫu xe)`}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={en ? 'Close comparison' : 'Đóng so sánh'}
                  className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={en ? 'Registration province' : 'Tỉnh / Thành đăng ký'}
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    {COMPARE_PROVINCES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                    <option value="Tỉnh / Thành khác">
                      {en ? 'Other province (2%)' : 'Tỉnh / Thành khác (2%)'}
                    </option>
                  </select>

                  <div
                    role="group"
                    aria-label={en ? 'Paperwork package' : 'Gói làm giấy tờ'}
                    className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800"
                  >
                    <button
                      type="button"
                      onClick={() => setPaperworkPackage('FULL')}
                      aria-pressed={paperworkPackage === 'FULL'}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        paperworkPackage === 'FULL'
                          ? 'bg-brand-700 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                      }`}
                    >
                      {en ? 'Full service' : 'Trọn gói'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaperworkPackage('SELF')}
                      aria-pressed={paperworkPackage === 'SELF'}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        paperworkPackage === 'SELF'
                          ? 'bg-brand-700 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                      }`}
                    >
                      {en ? 'Self-registered' : 'Tự đăng ký'}
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setDiffOnly((prev) => !prev)}
                  aria-pressed={diffOnly}
                  className={`inline-flex h-9 items-center gap-2 rounded-xl border px-3 text-xs font-medium transition ${
                    diffOnly
                      ? 'border-brand-600 bg-brand-50 text-brand-800 dark:border-brand-400 dark:bg-brand-950/60 dark:text-brand-200'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`inline-flex h-4 w-7 items-center rounded-full p-0.5 transition-colors ${
                      diffOnly ? 'bg-brand-700 dark:bg-brand-500' : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                  >
                    <span
                      className={`size-3 rounded-full bg-white shadow-xs transition-transform ${
                        diffOnly ? 'translate-x-3' : 'translate-x-0'
                      }`}
                    />
                  </span>
                  {en ? 'Differences only' : 'Chỉ hiện điểm khác biệt'}
                </button>
              </div>
            </header>

            {/* Border-Light Comparison Table (horizontal hairlines only, no white vertical dividers) */}
            <div className="flex-1 overflow-auto px-4 pb-6 sm:px-6">
              <table className="w-full min-w-[640px] border-separate border-spacing-0 text-left text-sm">
                <thead>
                  <tr>
                    <th
                      scope="col"
                      className="sticky top-0 z-20 w-44 border-b border-slate-200 bg-white/95 py-3.5 pr-4 align-bottom shadow-[0_1px_0_0_rgba(148,163,184,0.35)] backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 sm:w-56"
                    >
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {en ? 'Specification' : 'Tiêu chí'}
                      </p>
                      <p className="mt-0.5 text-[11px] font-normal tabular-nums text-slate-400 dark:text-slate-500">
                        {totalVisibleRows} {en ? 'specs' : 'thông số'}
                      </p>
                    </th>

                    {models.map((model) => {
                      const displayName = getDisplayName(model);
                      const categoryLabel = formatCategoryName(
                        model.category,
                        language,
                        model.categoryEn,
                      );
                      return (
                        <th
                          key={model.id}
                          scope="col"
                          className="sticky top-0 z-20 min-w-[190px] border-b border-slate-200 bg-white/95 p-3.5 px-4 align-top shadow-[0_1px_0_0_rgba(148,163,184,0.35)] backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95"
                        >
                          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
                            <ImageWithFallback
                              src={model.image ?? ''}
                              alt={displayName}
                              className="h-full w-full"
                            />
                            <button
                              type="button"
                              onClick={() => onRemove(model.id)}
                              aria-label={en ? `Remove ${displayName}` : `Bỏ ${displayName}`}
                              className="absolute right-2 top-2 z-10 grid size-6 place-items-center rounded-lg bg-white/90 text-slate-600 shadow-xs transition hover:bg-rose-50 hover:text-rose-700 dark:bg-slate-900/90 dark:text-slate-300 dark:hover:bg-rose-950/70 dark:hover:text-rose-300"
                            >
                              <X className="size-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          <div className="mt-2.5 space-y-1">
                            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              {model.brand}
                              {model.year ? ` · ${model.year}` : ''} · {categoryLabel}
                            </p>

                            <p className="line-clamp-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                              {displayName}
                            </p>

                            <div className="flex flex-wrap items-center gap-2.5 pt-0.5 text-[11px] font-medium tabular-nums">
                              {model.rating != null && model.rating > 0 && (
                                <span className="inline-flex items-center gap-0.5 text-slate-600 dark:text-slate-300">
                                  <Star className="size-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                                  {model.rating.toFixed(1)}
                                </span>
                              )}
                              {model.stockAvailable != null && (
                                <span
                                  className={
                                    model.stockAvailable > 0
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-amber-700 dark:text-amber-400'
                                  }
                                >
                                  {model.stockAvailable > 0
                                    ? en
                                      ? `In stock (${model.stockAvailable})`
                                      : `Sẵn kho (${model.stockAvailable})`
                                    : en
                                      ? 'Pre-order'
                                      : 'Đặt trước'}
                                </span>
                              )}
                            </div>
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>

                <tbody>
                  {visibleSections.length === 0 ? (
                    <tr>
                      <td
                        colSpan={models.length + 1}
                        className="py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                      >
                        {en
                          ? 'All verified specifications match across the selected models.'
                          : 'Tất cả thông số đã kiểm chứng giữa các xe đang chọn đều giống nhau.'}
                      </td>
                    </tr>
                  ) : (
                    visibleSections.map((section) => (
                      <SectionRows
                        key={section.id}
                        section={section}
                        columnCount={models.length + 1}
                        getBestIndices={getBestIndices}
                      />
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

interface SectionRowsProps {
  section: CompareSectionDef;
  columnCount: number;
  getBestIndices: (row: CompareRowDef) => Set<number>;
}

function SectionRows({ section, columnCount, getBestIndices }: SectionRowsProps) {
  return (
    <>
      <tr>
        <th
          colSpan={columnCount}
          scope="colgroup"
          className="border-y border-slate-100 bg-slate-50/90 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-brand-700 dark:border-slate-800/80 dark:bg-slate-800/50 dark:text-brand-300"
        >
          {section.title}
        </th>
      </tr>

      {section.rows.map((row) => {
        const winners = getBestIndices(row);
        const barStats = getRowBarStats(row);
        return (
          <tr
            key={row.id}
            className={
              row.highlightRow
                ? 'bg-brand-50/50 dark:bg-brand-950/30'
                : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
            }
          >
            <th
              scope="row"
              className="border-b border-slate-100 py-3 pr-4 align-top text-xs font-medium text-slate-600 dark:border-slate-800/70 dark:text-slate-400"
            >
              {row.label}
            </th>

            {row.cells.map((cell, index) => {
              const isWinner = winners.has(index);
              const barPct =
                barStats && cell.numeric != null && cell.numeric > 0 && !cell.isMissing
                  ? Math.max(16, Math.min(100, Math.round((cell.numeric / barStats.rowMax) * 100)))
                  : null;

              return (
                <td
                  key={`${row.id}-${index}`}
                  className={`border-b border-slate-100 px-4 py-3 align-top tabular-nums dark:border-slate-800/70 ${
                    isWinner
                      ? 'bg-brand-50/40 font-semibold text-slate-900 dark:bg-brand-950/25 dark:text-slate-100'
                      : row.highlightRow
                        ? 'font-bold text-brand-800 dark:text-brand-200'
                        : cell.isMissing
                          ? 'text-xs text-slate-400 dark:text-slate-500'
                          : 'font-medium text-slate-900 dark:text-slate-100'
                  }`}
                >
                  <div className="flex flex-col gap-1">
                    {cell.source?.url ? (
                      <a
                        href={cell.source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-brand-700 underline-offset-2 hover:underline dark:text-brand-300"
                      >
                        <span>{cell.source.name ?? cell.display}</span>
                        <ArrowUpRight className="size-3 shrink-0" aria-hidden="true" />
                      </a>
                    ) : (
                      <span>{cell.display}</span>
                    )}

                    {barPct !== null && (
                      <div
                        className="mt-1 h-1 w-28 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
                        aria-hidden="true"
                      >
                        <div
                          className={`h-full rounded-full transition-all ${
                            isWinner
                              ? 'bg-brand-700 dark:bg-brand-400'
                              : 'bg-slate-300 dark:bg-slate-500'
                          }`}
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                    )}

                    {cell.source?.checkedAt && (
                      <span className="text-[11px] font-normal text-slate-400 dark:text-slate-500">
                        {cell.source.checkedAt}
                      </span>
                    )}

                    {isWinner && row.bestLabel && (
                      <span className="text-[11px] font-semibold text-brand-700 dark:text-brand-300">
                        {row.bestLabel}
                      </span>
                    )}
                  </div>
                </td>
              );
            })}
          </tr>
        );
      })}
    </>
  );
}
