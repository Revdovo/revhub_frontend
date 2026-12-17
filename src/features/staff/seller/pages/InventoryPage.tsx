import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Bike, Check, CircleAlert, Clock3, LoaderCircle, RefreshCw, Search } from 'lucide-react';
import { useApp } from '../../../../context/AppContext';
import { useStaffServices } from '../../../../services/staff/useStaffServices';
import type { IndividualVehicle, MotorbikeModel } from '../../../../types';
import { formatDateTime, formatVehicleColor } from '../../../../utils/formatters';

const PANEL = 'rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900';
const PHONE_REGEX = /^(0|\+?84)[0-9]{8,10}$/;
const PAGE_SIZE = 20;
const VEHICLE_TYPES: Array<{ value: MotorbikeModel['category'] | ''; vi: string; en: string }> = [
  { value: '', vi: 'Tất cả loại xe', en: 'All vehicle types' },
  { value: 'SCOOTER', vi: 'Xe tay ga', en: 'Scooter' },
  { value: 'UNDERBONE', vi: 'Xe số', en: 'Underbone' },
  { value: 'MANUAL', vi: 'Xe côn tay', en: 'Manual clutch' },
  { value: 'ELECTRIC', vi: 'Xe điện', en: 'Electric' },
];

const failureText = (error: unknown, en: boolean) => {
  const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
  const status = typeof error === 'object' && error && 'status' in error ? Number(error.status) : 0;
  const raw = error instanceof Error ? error.message.trim() : '';
  if (code === 'CONFLICT' || status === 409 || /conflicts with the current resource state/i.test(raw)) {
    return en ? 'This vehicle was just held by another staff member or is no longer available.' : 'Xe này vừa được nhân viên khác giữ hoặc không còn khả dụng.';
  }
  if (code === 'FORBIDDEN' || status === 403) return en ? 'You are not allowed to manage this hold.' : 'Bạn không có quyền thao tác phiên giữ xe này.';
  if (raw && !/^Request failed \(\d+\)$/i.test(raw)) return raw;
  return en ? 'Something went wrong. Please try again.' : 'Có lỗi xảy ra. Vui lòng thử lại.';
};

const statusName = (status: IndividualVehicle['status'], en: boolean) => ({
  AVAILABLE: en ? 'Available' : 'Có sẵn',
  RESERVED: en ? 'Reserved' : 'Đang giữ',
  SOLD: en ? 'Sold' : 'Đã bán',
}[status]);

export const SellerInventoryPage = () => {
  const { language, systemConfig } = useApp();
  const en = language === 'en';
  const services = useStaffServices();
  const navigate = useNavigate();
  const [rows, setRows] = useState<IndividualVehicle[]>([]);
  const [searchText, setSearchText] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'' | IndividualVehicle['status']>('AVAILABLE');
  const [category, setCategory] = useState<MotorbikeModel['category'] | ''>('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [selectedId, setSelectedId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [durationHours, setDurationHours] = useState<24 | 48 | 72>(48);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const requestId = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(searchText.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  useEffect(() => {
    const current = ++requestId.current;
    setLoading(true);
    setError('');
    void services.inventory.listPage({ query, status: status || undefined, category: category || undefined, page, pageSize: PAGE_SIZE }).then((result) => {
      if (current !== requestId.current) return;
      setRows(result.data);
      setTotal(result.total);
      setSelectedId((selected) => result.data.some((item) => item.id === selected && item.status === 'AVAILABLE')
        ? selected
        : result.data.find((item) => item.status === 'AVAILABLE')?.id ?? '');
    }).catch((cause) => {
      if (current === requestId.current) setError(failureText(cause, en));
    }).finally(() => {
      if (current === requestId.current) setLoading(false);
    });
    return () => { requestId.current += 1; };
  }, [services, query, status, category, page, en, refreshTick]);

  useEffect(() => { setPage(1); }, [query, status, category]);

  const selected = useMemo(() => rows.find((item) => item.id === selectedId && item.status === 'AVAILABLE') ?? null, [rows, selectedId]);
  const countLabel = status ? statusName(status, en) : (en ? 'All statuses' : 'Tất cả trạng thái');

  const createHold = async () => {
    const cleanPhone = customerPhone.replace(/[\s.-]/g, '').trim();
    if (!selected || saving || !customerName.trim() || !PHONE_REGEX.test(cleanPhone)) return;
    setSaving(true);
    setError('');
    try {
      const hold = await services.holds.create({
        vehicleId: selected.id,
        customerName: customerName.trim(),
        customerPhone: cleanPhone,
        durationHours,
        note: note.trim() || undefined,
      });
      navigate(`/staff/seller/holds/${hold.id}`);
    } catch (cause) {
      setError(failureText(cause, en));
      const refreshed = await services.inventory.listPage({ query, status: status || undefined, category: category || undefined, page, pageSize: PAGE_SIZE }).catch(() => ({ data: [], page, pageSize: PAGE_SIZE, total: 0 }));
      setRows(refreshed.data);
      setTotal(refreshed.total);
      setSelectedId(refreshed.data.find((item) => item.status === 'AVAILABLE')?.id ?? '');
    } finally {
      setSaving(false);
    }
  };

  const available = rows.filter((item) => item.status === 'AVAILABLE').length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <header className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-blue-700">RevHub / Seller</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">{en ? 'Vehicle lookup & hold' : 'Tra cứu và giữ xe'}</h1>
          <p className="mt-2 text-sm text-slate-500">{en ? 'Find an available vehicle and prepare a deposit request for your customer.' : 'Tìm xe sẵn sàng, nhập thông tin khách và tạo phiên giữ xe.'}</p>
        </div>
        <button onClick={() => { setQuery(searchText.trim()); setError(''); setRefreshTick((t) => t + 1); }} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
          <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />{en ? 'Refresh' : 'Tải lại'}
        </button>
      </header>

      {error && <div role="alert" className="mb-4 flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200"><CircleAlert className="mt-0.5 size-4 shrink-0" />{error}</div>}

      <section className={`${PANEL} mb-5 grid gap-3 p-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:p-4`} aria-label={en ? 'Inventory search and filters' : 'Tìm kiếm và lọc kho xe'}>
        <label className="relative min-w-0">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder={en ? 'Search vehicle name or VIN...' : 'Tìm theo tên xe hoặc mã VIN...'} className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900" />
        </label>
        <select aria-label={en ? 'Filter vehicle status' : 'Lọc trạng thái xe'} value={status} onChange={(event) => setStatus(event.target.value as typeof status)} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900 sm:w-auto">
          <option value="">{en ? 'All statuses' : 'Tất cả trạng thái'}</option>
          <option value="AVAILABLE">{en ? 'Available' : 'Có sẵn'}</option>
          <option value="RESERVED">{en ? 'Reserved' : 'Đang giữ'}</option>
          <option value="SOLD">{en ? 'Sold' : 'Đã bán'}</option>
        </select>
        <select aria-label={en ? 'Filter vehicle type' : 'Lọc loại xe'} value={category} onChange={(event) => setCategory(event.target.value as typeof category)} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900 sm:w-auto">
          {VEHICLE_TYPES.map((item) => <option key={item.value || 'all'} value={item.value}>{en ? item.en : item.vi}</option>)}
        </select>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(320px,.85fr)]">
        <section aria-label={en ? 'Vehicle results' : 'Danh sách xe'}>
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-sm font-semibold">{en ? 'Vehicles' : 'Danh sách xe'} <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">{total}</span></p>
            <p className="text-xs text-slate-500">{available} {en ? 'available' : 'xe có sẵn'} · {countLabel}</p>
          </div>
          <div className={`${PANEL} divide-y divide-slate-100 overflow-hidden dark:divide-slate-800`} aria-busy={loading}>
            {rows.map((vehicle) => {
              const isSelected = vehicle.id === selectedId && vehicle.status === 'AVAILABLE';
              return <article key={vehicle.id} className={`flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4 ${isSelected ? 'bg-blue-50/60 ring-1 ring-inset ring-blue-500 dark:bg-blue-950/20' : ''}`}>
                <div className="flex min-w-0 items-center gap-3">
                  <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${vehicle.status === 'AVAILABLE' ? 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300' : 'bg-slate-100 text-slate-500 dark:bg-slate-800'}`}><Bike className="size-5" /></span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2"><p className="truncate font-semibold">{vehicle.modelName}</p><span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${vehicle.status === 'AVAILABLE' ? 'bg-emerald-100 text-emerald-800' : vehicle.status === 'RESERVED' ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-600'}`}>{statusName(vehicle.status, en)}</span></div>
                    <p className="mt-1 font-mono text-xs text-slate-500">{vehicle.vinNumber}</p>
                    <p className="mt-1 text-xs text-slate-500">{formatVehicleColor(vehicle.color, language)}{vehicle.status === 'RESERVED' ? ` · ${en ? 'Reserved for' : 'Đã giữ cho'} ${vehicle.heldByUser || (en ? 'customer' : 'khách')} · ${vehicle.holdDepositReceivedAt ? (en ? 'Deposit received' : 'Đã nhận cọc') : (en ? 'Awaiting deposit' : 'Chờ thanh toán cọc')}` : ''}</p>
                    {vehicle.heldExpiresAt && vehicle.status === 'RESERVED' && <p className="mt-1 text-[11px] text-amber-700">{en ? 'Expires' : 'Hết hạn'} {formatDateTime(vehicle.heldExpiresAt, language)}</p>}
                  </div>
                </div>
                <div className="flex shrink-0 gap-2 pl-[52px] sm:pl-0">
                  {vehicle.status === 'AVAILABLE' ? (
                    <button onClick={() => setSelectedId(vehicle.id)} className={`min-h-10 rounded-lg px-3 text-xs font-semibold ${isSelected ? 'bg-blue-700 text-white' : 'border border-blue-200 text-blue-800 hover:bg-blue-50 dark:border-blue-900 dark:text-blue-200'}`}>{isSelected ? <><Check className="mr-1 inline size-3.5" />{en ? 'Selected' : 'Đang chọn'}</> : (en ? 'Select' : 'Chọn xe')}</button>
                  ) : vehicle.status === 'RESERVED' && vehicle.activeHoldId ? (
                    <Link to={`/staff/seller/holds/${vehicle.activeHoldId}`} className="inline-flex min-h-10 items-center rounded-lg border border-amber-300 px-3 text-xs font-semibold text-amber-900 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-200 dark:hover:bg-amber-950/40">{en ? 'View hold' : 'Xem giữ chỗ'}</Link>
                  ) : null}
                </div>
              </article>;
            })}
            {loading && rows.length === 0 && <div className="space-y-3 p-4" aria-label={en ? 'Loading vehicles' : 'Đang tải xe'}><div className="h-14 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" /><div className="h-14 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" /></div>}
            {!loading && rows.length === 0 && <div className="px-5 py-12 text-center"><Bike className="mx-auto size-8 text-slate-400" /><p className="mt-3 font-semibold">{en ? 'No vehicles found' : 'Không tìm thấy xe'}</p><p className="mt-1 text-sm text-slate-500">{en ? 'Try another VIN or filter.' : 'Thử mã VIN hoặc bộ lọc khác.'}</p></div>}
          </div>
          <div className="mt-3 flex flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">{total === 0 ? (en ? '0 vehicles' : '0 xe') : `${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, total)} / ${total} ${en ? 'vehicles' : 'xe'}`}</p>
            <div className="flex items-center gap-2">
              <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => Math.max(1, current - 1))} className="min-h-10 rounded-lg border border-slate-200 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700">{en ? 'Previous' : 'Trước'}</button>
              <span className="min-w-20 text-center text-xs text-slate-600 dark:text-slate-300">{en ? 'Page' : 'Trang'} {page} / {totalPages}</span>
              <button type="button" disabled={page >= totalPages || loading} onClick={() => setPage((current) => Math.min(totalPages, current + 1))} className="min-h-10 rounded-lg border border-slate-200 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700">{en ? 'Next' : 'Sau'}</button>
            </div>
          </div>
        </section>

        <aside className={`${PANEL} p-4 sm:p-5 lg:sticky lg:top-5`}>
          <div className="mb-4 border-b border-slate-100 pb-3 dark:border-slate-800">
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700">{en ? 'Create a vehicle hold' : 'Tạo phiên giữ xe'}</p>
            <h2 className="mt-1 font-semibold">{selected?.modelName ?? (en ? 'Select an available vehicle' : 'Chọn xe còn sẵn')}</h2>
            {selected && <p className="mt-1 font-mono text-xs text-slate-500">{selected.vinNumber}</p>}
          </div>

          {!selected ? <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500 dark:bg-slate-800/60">{en ? 'Choose an available vehicle from the list to enter customer details.' : 'Chọn một xe có sẵn trong danh sách để nhập thông tin khách.'}</div> : <>
            <label className="block text-sm font-medium">{en ? 'Customer name' : 'Tên khách hàng'}<input value={customerName} onChange={(event) => setCustomerName(event.target.value)} maxLength={120} autoComplete="name" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm dark:border-slate-700 dark:bg-slate-950" placeholder={en ? 'Customer full name' : 'Họ và tên khách'} /></label>
            <label className="mt-3 block text-sm font-medium">{en ? 'Phone number' : 'Số điện thoại'}<input value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} maxLength={15} inputMode="tel" autoComplete="tel" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm dark:border-slate-700 dark:bg-slate-950" placeholder="09xx xxx xxx" /></label>
            {customerPhone.trim().length > 0 && !/^(0|\+?84)[0-9]{8,10}$/.test(customerPhone.replace(/[\s.-]/g, '').trim()) && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {en ? 'Enter a valid Vietnamese phone number (e.g. 0901234567).' : 'Nhập số điện thoại hợp lệ (ví dụ: 0901234567).'}
              </p>
            )}
            <fieldset className="mt-4"><legend className="text-sm font-medium">{en ? 'Hold duration' : 'Thời gian giữ xe'}</legend><div className="mt-2 grid grid-cols-3 gap-2">{([24, 48, 72] as const).map((hours) => <button type="button" key={hours} onClick={() => setDurationHours(hours)} className={`min-h-10 rounded-lg border text-xs font-semibold ${durationHours === hours ? 'border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-200' : 'border-slate-200 dark:border-slate-700'}`}>{hours} {en ? 'hours' : 'giờ'}</button>)}</div><p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500"><Clock3 className="mt-0.5 size-3.5 shrink-0" />{en ? 'The VIN is locked exclusively for this walk-in customer and released automatically if it expires before conversion.' : 'Số khung VIN được khóa độc quyền cho khách tại showroom và tự động nhả về kho nếu hết hạn.'}</p></fieldset>
            <label className="mt-4 block text-sm font-medium">{en ? 'Note (optional)' : 'Ghi chú (không bắt buộc)'}<textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={300} rows={2} className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" placeholder={en ? 'For example: customer will pay at counter' : 'Ví dụ: khách hẹn thanh toán cọc tại quầy'} /></label>
            <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 text-sm dark:bg-slate-800"><span className="text-slate-600 dark:text-slate-300">{en ? 'Expected deposit' : 'Tiền cọc dự kiến'}</span><strong>{new Intl.NumberFormat(en ? 'en-US' : 'vi-VN').format(systemConfig.minDepositAmount)} ₫</strong></div>
            <button disabled={saving || !customerName.trim() || !/^(0|\+?84)[0-9]{8,10}$/.test(customerPhone.replace(/[\s.-]/g, '').trim())} onClick={() => void createHold()} className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-45">{saving && <LoaderCircle className="size-4 animate-spin" />}{saving ? (en ? 'Holding vehicle…' : 'Đang giữ xe…') : (en ? 'Lock VIN & create hold' : 'Khóa VIN & tạo phiên giữ xe')}</button>
            <button onClick={() => { setSelectedId(''); setCustomerName(''); setCustomerPhone(''); setNote(''); }} className="mt-2 min-h-10 w-full text-xs font-medium text-slate-500 hover:text-slate-800">{en ? 'Cancel selection' : 'Hủy chọn xe'}</button>
          </>}
        </aside>
      </div>
    </main>
  );
};
