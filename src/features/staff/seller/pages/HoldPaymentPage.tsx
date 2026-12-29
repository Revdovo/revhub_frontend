import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Check, CircleAlert, Clock3, LoaderCircle } from 'lucide-react';
import { useApp } from '../../../../context/AppContext';
import { useStaffServices } from '../../../../services/staff/useStaffServices';
import type { InventoryHold } from '../../../../types';
import { formatDateTime, formatVehicleColor } from '../../../../utils/formatters';
import { VIETNAM_PROVINCES } from '../../../../utils/provinces';
import { ConfirmDialog } from '../../../../components/ui/ConfirmDialog';

const PANEL = 'rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900';

const getErrorMessage = (error: unknown, en: boolean) => {
  const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
  const raw = error instanceof Error ? error.message.trim() : '';
  if (raw && !/^Request failed \(\d+\)$/i.test(raw)) return raw;
  if (code === 'CONFLICT') return en ? 'This hold has expired or changed. Reload the latest status.' : 'Phiên giữ đã hết hạn hoặc thay đổi. Hãy tải lại trạng thái mới nhất.';
  if (code === 'FORBIDDEN') return en ? 'You are not allowed to manage this hold.' : 'Bạn không có quyền thao tác phiên giữ này.';
  return en ? 'Unable to load this hold.' : 'Không thể tải phiên giữ xe.';
};

const formatCountdown = (milliseconds: number) => {
  const total = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(total / 3600).toString().padStart(2, '0');
  const minutes = Math.floor((total % 3600) / 60).toString().padStart(2, '0');
  const seconds = (total % 60).toString().padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
};

export const HoldPaymentPage = () => {
  const { holdId = '' } = useParams();
  const { language, currentUser, role, systemConfig } = useApp();
  const en = language === 'en';
  const services = useStaffServices();
  const navigate = useNavigate();
  const [hold, setHold] = useState<InventoryHold | null>(null);
  const [now, setNow] = useState(Date.now());
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [province, setProvince] = useState('TP. Hồ Chí Minh');
  const [paperworkPackage, setPaperworkPackage] = useState<'SELF' | 'FULL'>('FULL');
  const [identityNumber, setIdentityNumber] = useState('');
  const [confirmRelease, setConfirmRelease] = useState(false);
  const expiryRefreshStarted = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await services.holds.byId(holdId);
      if (!result) throw new Error(en ? 'Hold not found.' : 'Không tìm thấy phiên giữ xe.');
      setHold(result);
    } catch (cause) {
      setError(getErrorMessage(cause, en));
    } finally {
      setLoading(false);
    }
  }, [services, holdId, en]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (hold?.status === 'ACTIVE' && Date.parse(hold.expiresAt) <= now && !expiryRefreshStarted.current) {
      expiryRefreshStarted.current = true;
      void load();
    }
  }, [hold?.status, hold?.expiresAt, now, load]);

  const remaining = hold ? Math.max(0, Date.parse(hold.expiresAt) - now) : 0;
  const depositReceived = Boolean(hold?.depositReceivedAt);
  const isActive = hold?.status === 'ACTIVE' && remaining > 0 && !depositReceived;
  const expired = !depositReceived && (hold?.status === 'EXPIRED' || (hold?.status === 'ACTIVE' && remaining === 0));

  const extend = async () => {
    if (!hold || !isActive || working) return;
    setWorking(true);
    setError('');
    try {
      const updated = await services.holds.extend(hold.id, 24);
      expiryRefreshStarted.current = false;
      setHold({ ...hold, ...updated });
      setNow(Date.now());
      setMessage(en ? 'The vehicle hold and payment deadline were extended by 24 hours.' : 'Đã gia hạn giữ xe và hạn thanh toán thêm 24 giờ.');
    } catch (cause) {
      setError(getErrorMessage(cause, en));
      await load();
    } finally {
      setWorking(false);
    }
  };

  const release = async () => {
    if (!hold || !isActive || working) return;
    setWorking(true);
    setError('');
    try {
      await services.holds.release(hold.id);
      setConfirmRelease(false);
      navigate('/staff/seller/inventory', { replace: true });
    } catch (cause) {
      setConfirmRelease(false);
      setError(getErrorMessage(cause, en));
      await load();
    } finally {
      setWorking(false);
    }
  };

  const convertToOrder = async () => {
    if (!hold || !isActive || working || !province.trim()) return;
    const trimmedId = identityNumber.trim();
    if (trimmedId && !/^\d{9}(\d{3})?$/.test(trimmedId)) {
      setError(en ? 'ID number must be 9 or 12 digits.' : 'Số CCCD phải gồm 9 hoặc 12 chữ số.');
      return;
    }
    setWorking(true);
    setError('');
    try {
      const created = await services.holds.convertToOrder(hold.id, {
        province: province.trim(),
        paperworkPackage,
        ...(trimmedId ? { identityNumber: trimmedId } : {}),
      });
      const target = role === 'ADMIN' ? `/staff/admin/orders/${created.id}` : `/staff/seller/orders/${created.id}`;
      navigate(target, { replace: true });
    } catch (cause) {
      setError(getErrorMessage(cause, en));
      await load();
    } finally {
      setWorking(false);
    }
  };

  const sharePaymentInfo = async () => {
    if (!hold) return;
    const formattedDeposit = new Intl.NumberFormat(en ? 'en-US' : 'vi-VN').format(hold.depositAmount ?? systemConfig.minDepositAmount);
    const text = en
      ? `RevHub Showroom Hold: ${hold.vehicleModel || 'motorcycle'} (VIN: ${hold.vinNumber || 'pending'}). Expected deposit at showroom counter: ${formattedDeposit} VND. Hold expires: ${new Date(hold.expiresAt).toLocaleString('en-US')}.`
      : `Phiếu giữ xe tại Showroom RevHub: ${hold.vehicleModel || 'xe máy'} (VIN: ${hold.vinNumber || 'chưa có'}). Tiền cọc tại quầy: ${formattedDeposit} ₫. Hạn giữ xe: ${new Date(hold.expiresAt).toLocaleString('vi-VN')}.`;
    try {
      if (navigator.share) await navigator.share({ title: en ? 'Showroom hold receipt' : 'Phiếu giữ xe showroom', text });
      else {
        await navigator.clipboard.writeText(text);
        setMessage(en ? 'Hold receipt details copied to clipboard.' : 'Đã sao chép thông tin phiếu giữ xe.');
      }
    } catch (cause) {
      if (cause instanceof Error && cause.name === 'AbortError') return;
      setError(en ? 'Could not open sharing. Copy the hold details manually.' : 'Không mở được chức năng chia sẻ. Vui lòng sao chép thủ công.');
    }
  };

  if (loading && !hold) return <main className="mx-auto max-w-6xl px-4 py-8"><div className={`${PANEL} h-80 animate-pulse bg-slate-100 dark:bg-slate-800`} /></main>;
  if (!hold) return <main className="mx-auto max-w-3xl px-4 py-8"><div role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{error}<div><Link className="mt-3 inline-block font-semibold underline" to="/staff/seller/inventory">{en ? 'Back to vehicle lookup' : 'Quay lại tra cứu xe'}</Link></div></div></main>;

  const depositAmount = hold.depositAmount ?? systemConfig.minDepositAmount;
  const model = hold.vehicleModel || (en ? 'Motorcycle' : 'Xe máy');
  const customer = hold.customerName || (en ? 'Customer name unavailable' : 'Chưa có tên khách');

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <p className="text-xs font-bold uppercase tracking-[.16em] text-blue-700">RevHub / Seller / {en ? 'Vehicle hold' : 'Giữ xe'}</p>
      <div className="mt-1 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{depositReceived ? (en ? 'Deposit received · ready to create order' : 'Đã nhận cọc · sẵn sàng tạo đơn') : expired ? (en ? 'Hold expired' : 'Phiên giữ xe đã hết hạn') : hold.status === 'RELEASED' ? (en ? 'Vehicle released' : 'Xe đã được nhả') : hold.status === 'CONVERTED' ? (en ? 'Hold completed' : 'Phiên giữ đã hoàn tất') : (en ? 'Vehicle held · waiting for customer deposit' : 'Đã giữ xe · chờ khách thanh toán cọc')}</h1><p className="mt-1 text-sm text-slate-500">{en ? 'Hold reference' : 'Mã phiên giữ'}: <span className="font-mono">{hold.id.slice(0, 8).toUpperCase()}</span></p></div>
        <Link to="/staff/seller/inventory" className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-200 px-3 text-sm font-semibold dark:border-slate-700">{en ? 'Back to lookup' : 'Quay lại tra cứu'}</Link>
      </div>

      {error && <div role="alert" className="mt-4 flex gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200"><CircleAlert className="size-4 shrink-0" />{error}</div>}
      {message && <div role="status" className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{message}</div>}

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="space-y-4">
          <div className={`rounded-2xl px-4 py-4 sm:px-5 ${isActive ? 'bg-amber-100 text-amber-950 dark:bg-amber-950/50 dark:text-amber-100' : expired ? 'bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-100' : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100'}`}>
            <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-semibold">{depositReceived ? (en ? 'Deposit status' : 'Trạng thái tiền cọc') : (en ? 'Time remaining on vehicle hold' : 'Thời gian giữ xe còn lại')}</p><p className="mt-1 font-mono text-3xl font-bold tabular-nums sm:text-4xl">{depositReceived ? (en ? 'Received' : 'Đã nhận cọc') : isActive ? formatCountdown(remaining) : (expired ? (en ? 'Expired' : 'Đã hết hạn') : (en ? 'Inactive' : 'Đã kết thúc'))}</p></div><p className="max-w-52 text-xs leading-relaxed">{depositReceived ? (en ? 'The deposit was recorded. Create the customer order next.' : 'Đã ghi nhận khoản cọc. Bước tiếp theo là tạo đơn cho khách.') : isActive ? `${en ? 'Expires at' : 'Hết hạn lúc'} ${formatDateTime(hold.expiresAt, language)}` : expired ? (en ? 'The vehicle was returned to Available. A late deposit is only accepted if no one else has held the vehicle.' : 'Xe đã được trả về Có sẵn. Chỉ nhận cọc đến muộn nếu xe chưa được người khác giữ.') : (en ? 'This hold is no longer active.' : 'Phiên giữ này không còn hiệu lực.')}</p></div>
          </div>

          <section className={`${PANEL} p-4 sm:p-5`}>
            <h2 className="text-xs font-bold uppercase tracking-wider text-blue-700">{en ? 'Vehicle and customer' : 'Thông tin xe và khách hàng'}</h2>
            <dl className="mt-3 divide-y divide-slate-100 text-sm dark:divide-slate-800">
              <div className="flex justify-between gap-3 py-2"><dt className="text-slate-500">{en ? 'Vehicle' : 'Xe'}</dt><dd className="text-right font-semibold">{model}</dd></div>
              <div className="flex justify-between gap-3 py-2"><dt className="text-slate-500">{en ? 'VIN' : 'Mã xe (VIN)'}</dt><dd className="text-right font-mono text-xs font-semibold">{hold.vinNumber || '—'}</dd></div>
              {hold.color && <div className="flex justify-between gap-3 py-2"><dt className="text-slate-500">{en ? 'Color' : 'Màu xe'}</dt><dd className="text-right">{formatVehicleColor(hold.color, language)}</dd></div>}
              <div className="flex justify-between gap-3 py-2"><dt className="text-slate-500">{en ? 'Customer' : 'Khách hàng'}</dt><dd className="text-right font-semibold">{customer}{hold.customerPhone && <span className="block font-normal text-slate-600 dark:text-slate-400">{hold.customerPhone}</span>}</dd></div>
              <div className="flex justify-between gap-3 py-2"><dt className="text-slate-500">Seller</dt><dd className="text-right font-semibold">{hold.sellerName || currentUser?.name || '—'}{hold.sellerPhone && <span className="block font-normal text-slate-600 dark:text-slate-400">{hold.sellerPhone}</span>}</dd></div>
            </dl>
          </section>

          <section className={`${PANEL} p-4 sm:p-5`}>
            <h2 className="text-xs font-bold uppercase tracking-wider text-blue-700">{en ? 'Progress' : 'Tiến trình'}</h2>
            <ol className="mt-3 space-y-3 text-sm">
              <li className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300"><span className="grid size-5 place-items-center rounded-full bg-emerald-100"><Check className="size-3.5" /></span>{en ? 'Vehicle held (Reserved)' : 'Đã giữ xe (Reserved)'}</li>
              <li className={`flex items-center gap-2 ${isActive ? 'font-semibold text-blue-800 dark:text-blue-200' : expired ? 'text-rose-700 dark:text-rose-300' : depositReceived ? 'text-emerald-800 dark:text-emerald-300' : 'text-slate-500'}`}><span className={`grid size-5 place-items-center rounded-full border ${isActive ? 'border-blue-600' : expired ? 'border-rose-500' : depositReceived ? 'border-emerald-600' : 'border-slate-300'}`}>{expired ? <CircleAlert className="size-3.5" /> : depositReceived ? <Check className="size-3.5" /> : <span className="text-[11px] font-bold">2</span>}</span>{expired ? (en ? 'Hold expired before deposit' : 'Hết hạn khi chưa nhận cọc') : depositReceived ? (en ? 'Deposit received' : 'Đã nhận cọc') : (en ? 'Waiting for customer deposit' : 'Chờ khách thanh toán cọc')}</li>
              <li className={`flex items-center gap-2 ${depositReceived ? 'font-semibold text-blue-800 dark:text-blue-200' : 'text-slate-400'}`}><span className={`grid size-5 place-items-center rounded-full border ${depositReceived ? 'border-blue-600' : 'border-slate-300'}`}>{depositReceived ? <span className="text-[11px] font-bold">3</span> : <span className="text-[11px] font-medium">3</span>}</span>{en ? 'Create customer order' : 'Tạo đơn hàng cho khách'}</li>
            </ol>
          </section>
        </section>

        <aside className={`${PANEL} p-4 sm:p-5`}>
          <p className="text-xs font-bold uppercase tracking-wider text-blue-700">{en ? 'Showroom counter deposit & order' : 'Ghi nhận cọc tại quầy & tạo đơn'}</p>
          <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 text-xs dark:bg-slate-800"><span className="text-slate-500">{en ? 'Counter deposit' : 'Tiền cọc tại quầy'}</span><strong className="text-sm">{new Intl.NumberFormat(en ? 'en-US' : 'vi-VN').format(depositAmount)} ₫</strong></div>

          {isActive && (
            <div className="mt-3 space-y-2.5 rounded-xl border border-blue-200 bg-blue-50/60 p-3 dark:border-blue-900 dark:bg-blue-950/20">
              <p className="text-xs font-semibold text-blue-900 dark:text-blue-200">{en ? 'Confirm counter deposit & create order' : 'Xác nhận đã thu cọc & chuyển thành đơn'}</p>
              <label className="block text-xs text-slate-600 dark:text-slate-300">
                {en ? 'Registration province' : 'Tỉnh/thành đăng ký'}
                <select value={province} onChange={(e) => setProvince(e.target.value)} className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900">
                  {VIETNAM_PROVINCES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </label>
              <label className="block text-xs text-slate-600 dark:text-slate-300">
                {en ? 'Paperwork package' : 'Gói giấy tờ'}
                <select value={paperworkPackage} onChange={(e) => setPaperworkPackage(e.target.value as 'SELF' | 'FULL')} className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900">
                  <option value="FULL">{en ? 'Full service' : 'Trọn gói giấy tờ'}</option>
                  <option value="SELF">{en ? 'Self-managed' : 'Tự làm giấy tờ'}</option>
                </select>
              </label>
              <label className="block text-xs text-slate-600 dark:text-slate-300">
                {en ? 'ID / CCCD (optional)' : 'Số CCCD (tùy chọn)'}
                <input
                  value={identityNumber}
                  maxLength={12}
                  inputMode="numeric"
                  placeholder={en ? '9 or 12 digits' : '9 hoặc 12 số'}
                  onChange={(e) => setIdentityNumber(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </label>
              <button disabled={working || !province.trim()} onClick={() => void convertToOrder()} className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-3 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-45">
                {working && <LoaderCircle className="size-3.5 animate-spin" />}
                {en ? 'Confirm deposit & create order' : 'Xác nhận cọc & tạo đơn hàng'}
              </button>
            </div>
          )}

          <button disabled={!isActive} onClick={() => void sharePaymentInfo()} className="mt-3 min-h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:text-slate-200">{en ? 'Copy hold receipt' : 'Sao chép phiếu giữ xe'}</button>
          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            {role === 'ADMIN' ? (
              <button disabled={!isActive || working} onClick={() => void extend()} className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-blue-300 text-xs font-semibold text-blue-800 disabled:opacity-40 dark:border-blue-900 dark:text-blue-200">{working ? <LoaderCircle className="size-3.5 animate-spin" /> : <Clock3 className="size-3.5" />}{en ? 'Extend +24h' : 'Gia hạn +24h'}</button>
            ) : (
              <Link to="/staff/seller/today" className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-blue-300 px-2 text-center text-xs font-semibold text-blue-800 dark:border-blue-900 dark:text-blue-200">{en ? 'Request extension' : 'Xin duyệt gia hạn'}</Link>
            )}
            <button disabled={!isActive || working} onClick={() => setConfirmRelease(true)} className="min-h-10 rounded-lg border border-rose-200 text-xs font-semibold text-rose-700 disabled:opacity-40 dark:border-rose-900 dark:text-rose-300">{en ? 'Release vehicle' : 'Nhả xe'}</button>
          </div>
          {loading && hold && <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-slate-500"><LoaderCircle className="size-3.5 animate-spin" />{en ? 'Refreshing hold status…' : 'Đang cập nhật trạng thái phiên giữ…'}</p>}
        </aside>
      </div>

      <ConfirmDialog
        open={confirmRelease}
        title={en ? 'Release held vehicle?' : 'Nhả xe đang giữ?'}
        description={en ? 'This ends the customer hold immediately and returns the VIN to Available stock.' : 'Thao tác này kết thúc phiên giữ xe ngay và trả VIN về trạng thái Có sẵn.'}
        confirmLabel={en ? 'Release vehicle' : 'Nhả xe'}
        cancelLabel={en ? 'Keep hold' : 'Giữ lại'}
        danger
        busy={working}
        onConfirm={() => void release()}
        onCancel={() => setConfirmRelease(false)}
      />
    </main>
  );
};
