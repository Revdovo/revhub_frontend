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
  const [values, setValues] = useState<SystemConfig>({
    ...config,
    checkoutHoldMinutes: config.checkoutHoldMinutes ?? 30,
  });
  const [saving, setSaving] = useState(false);
  const en = language === 'en';

  useEffect(() => {
    setValues({
      ...config,
      checkoutHoldMinutes: config.checkoutHoldMinutes ?? 30,
    });
  }, [config]);

  const fields: Array<{ key: keyof SystemConfig; label: string; min: number; max?: number }> = [
    {
      key: 'avgGasPricePerLiter',
      label: en ? 'Average fuel price (VND/L)' : 'Giá xăng tham khảo (VND/L)',
      min: 0,
    },
    {
      key: 'minDepositAmount',
      label: en ? 'Minimum deposit (VND)' : 'Tiền cọc tối thiểu (VND)',
      min: 1000,
      max: 1_000_000_000,
    },
    {
      key: 'reservationHoldHours',
      label: en ? 'Showroom hold duration (hours)' : 'Thời lượng giữ xe tại quầy (giờ)',
      min: 1,
      max: 168,
    },
    {
      key: 'checkoutHoldMinutes',
      label: en ? 'Online checkout hold duration (minutes)' : 'Thời hạn giữ cọc trực tuyến (phút)',
      min: 5,
      max: 1440,
    },
  ];

  const initialNormalized = {
    ...config,
    checkoutHoldMinutes: config.checkoutHoldMinutes ?? 30,
  };

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        setSaving(true);
        try {
          await onSave({
            ...values,
            checkoutHoldMinutes: values.checkoutHoldMinutes ?? 30,
          });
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

      {fields.map(({ key, label, min, max }) => (
        <label key={key} className="text-sm font-medium">
          {label}
          <input
            min={min}
            max={max}
            step="1"
            type="number"
            value={values[key] ?? (key === 'checkoutHoldMinutes' ? 30 : 0)}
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
          disabled={saving || JSON.stringify(values) === JSON.stringify(initialNormalized)}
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
