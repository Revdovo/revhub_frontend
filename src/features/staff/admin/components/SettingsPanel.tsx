import { useEffect, useState } from 'react';
import type { SystemConfig } from '../../../../types';

export const SettingsPanel = ({
  config,
  language,
  onSave,
}: {
  config: SystemConfig;
  language: 'vi' | 'en';
  onSave: (patch: Partial<SystemConfig>) => Promise<void>;
}) => {
  const [values, setValues] = useState(config);
  const [saving, setSaving] = useState(false);
  const en = language === 'en';

  useEffect(() => {
    setValues(config);
  }, [config]);

  const fields: Array<[keyof SystemConfig, string, string]> = [
    [
      'avgGasPricePerLiter',
      en ? 'Average fuel price (VND/L)' : 'Giá xăng tham khảo (VND/L)',
      'number',
    ],
    [
      'minDepositAmount',
      en ? 'Minimum deposit (VND)' : 'Tiền cọc tối thiểu (VND)',
      'number',
    ],
    [
      'reservationHoldHours',
      en ? 'Vehicle hold duration (hours)' : 'Thời lượng giữ xe (giờ)',
      'number',
    ],
  ];

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        setSaving(true);
        try {
          await onSave(values);
        } finally {
          setSaving(false);
        }
      }}
      className="mb-5 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2"
    >
      <div className="sm:col-span-2">
        <h2 className="text-lg font-bold">
          {en ? 'Prototype business settings' : 'Cấu hình nghiệp vụ prototype'}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {en
            ? 'Changes are saved to Supabase and apply to future quotes and holds. Existing orders keep their saved details.'
            : 'Thay đổi được lưu trên Supabase và áp dụng cho báo giá, lượt giữ xe mới. Đơn hiện có giữ nguyên thông tin đã lưu.'}
        </p>
      </div>

      {fields.map(([key, label]) => (
        <label key={key} className="text-sm font-medium">
          {label}
          <input
            min="0"
            step="1"
            type="number"
            value={values[key]}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                [key]: Number(event.target.value),
              }))
            }
            className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950"
          />
        </label>
      ))}

      <div className="sm:col-span-2">
        <button
          disabled={saving || JSON.stringify(values) === JSON.stringify(config)}
          className="min-h-11 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-40"
        >
          {saving
            ? en ? 'Saving…' : 'Đang lưu…'
            : en ? 'Save settings' : 'Lưu cấu hình'}
        </button>
      </div>
    </form>
  );
};
