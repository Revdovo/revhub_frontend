import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, ClipboardCheck, Clock, Coins, PackagePlus, Users, Wallet } from 'lucide-react';
import { api } from '../../../services/apiClient';
import { useApp } from '../../../context/AppContext';
import { formatOrderStatus, formatVnd } from '../../../utils/formatters';

type SalesData = {
  windowDays: number;
  attribution: string;
  ordersCreated: number;
  orderLifecycle: Record<string, number>;
  depositAmount: number;
  dealerBalanceAmount: number;
  completedHandovers: number;
  linkedLeadOrders: number;
  tasksCompleted: number;
  tasksDue: number;
  tasksOverdue: number;
};

type Seller = { id: string; full_name: string; role: string; status: string };

export function SalesAnalyticsPanel() {
  const { role, language } = useApp();
  const en = language === 'en';
  const isAdmin = role === 'ADMIN';
  const [days, setDays] = useState(30);
  const [sellerId, setSellerId] = useState('');
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [data, setData] = useState<SalesData | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const requestSeqRef = useRef(0);

  useEffect(() => {
    if (isAdmin) {
      void api<Array<Seller>>('/admin/staff')
        .then((rows) => setSellers(rows.filter((seller) => seller.role === 'SELLER' && seller.status === 'ACTIVE')))
        .catch(() => setSellers([]));
    }
  }, [isAdmin]);

  const load = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    setBusy(true);
    setError('');
    try {
      const q = new URLSearchParams({ windowDays: String(days) });
      if (isAdmin && sellerId) q.set('sellerId', sellerId);
      const path = isAdmin ? '/admin/analytics/sales' : '/staff/analytics/sales';
      const result = await api<SalesData>(`${path}?${q}`);
      if (seq === requestSeqRef.current) setData(result);
    } catch (cause) {
      if (seq === requestSeqRef.current) {
        setData(null);
        setError(cause instanceof Error ? cause.message : en ? 'Could not load sales report.' : 'Không tải được báo cáo.');
      }
    } finally {
      if (seq === requestSeqRef.current) setBusy(false);
    }
  }, [days, isAdmin, sellerId, en]);

  useEffect(() => {
    void load();
  }, [load]);

  const metrics = data
    ? [
        {
          label: en ? 'New orders' : 'Đơn hàng tạo mới',
          value: data.ordersCreated,
          Icon: PackagePlus,
          tone: 'text-brand-700 bg-brand-50 dark:text-brand-300 dark:bg-brand-950/60',
        },
        {
          label: en ? 'Completed handovers' : 'Đã bàn giao',
          value: data.completedHandovers,
          Icon: CheckCircle2,
          tone: 'text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950/60',
        },
        {
          label: en ? 'Confirmed deposits' : 'Tiền cọc đã xác nhận',
          value: formatVnd(data.depositAmount, language),
          Icon: Coins,
          tone: 'text-sky-700 bg-sky-50 dark:text-sky-300 dark:bg-sky-950/60',
        },
        {
          label: en ? 'Dealer balance recorded' : 'Số dư ghi nhận tại đại lý',
          value: formatVnd(data.dealerBalanceAmount, language),
          Icon: Wallet,
          tone: 'text-indigo-700 bg-indigo-50 dark:text-indigo-300 dark:bg-indigo-950/60',
        },
        {
          label: en ? 'Lead-linked orders' : 'Đơn có liên kết lead',
          value: data.linkedLeadOrders,
          Icon: Users,
          tone: 'text-slate-700 bg-slate-100 dark:text-slate-300 dark:bg-slate-800',
        },
        {
          label: en ? 'Tasks completed' : 'Tác vụ hoàn tất',
          value: data.tasksCompleted,
          Icon: ClipboardCheck,
          tone: 'text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950/60',
        },
        {
          label: en ? 'Tasks due in period' : 'Tác vụ đến hạn trong kỳ',
          value: data.tasksDue,
          Icon: Clock,
          tone: 'text-amber-700 bg-amber-50 dark:text-amber-300 dark:bg-amber-950/60',
        },
        {
          label: en ? 'Overdue tasks' : 'Tác vụ quá hạn',
          value: data.tasksOverdue,
          Icon: AlertTriangle,
          tone:
            data.tasksOverdue > 0
              ? 'text-rose-700 bg-rose-50 dark:text-rose-300 dark:bg-rose-950/60'
              : 'text-slate-700 bg-slate-100 dark:text-slate-300 dark:bg-slate-800',
          alert: data.tasksOverdue > 0,
        },
      ]
    : [];

  const lifecycleEntries = data ? Object.entries(data.orderLifecycle) : [];

  return (
    <div className="mx-auto mt-4 max-w-7xl px-4 sm:px-6 lg:px-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-brand-700 dark:text-brand-300">
              {en ? 'Performance' : 'Hiệu suất'}
            </p>
            <h2 className="mt-0.5 text-lg font-bold text-slate-900 dark:text-slate-100">
              {en ? 'Sales analytics' : 'Hiệu suất bán hàng'}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {en
                ? 'Recorded deposits and dealer balances (non-accounting). Orders are attributed to the assigned seller.'
                : 'Tiền cọc và số dư ghi nhận; không phải doanh thu kế toán. Đơn hàng được quy về người đang phụ trách.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {isAdmin && (
              <select
                aria-label={en ? 'Filter seller' : 'Lọc nhân viên bán hàng'}
                value={sellerId}
                onChange={(e) => setSellerId(e.target.value)}
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="">{en ? 'All sellers' : 'Toàn bộ Seller'}</option>
                {sellers.map((seller) => (
                  <option key={seller.id} value={seller.id}>
                    {seller.full_name}
                  </option>
                ))}
              </select>
            )}
            <select
              aria-label={en ? 'Report time window' : 'Khoảng thời gian báo cáo'}
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value={7}>{en ? '7 days' : '7 ngày'}</option>
              <option value={30}>{en ? '30 days' : '30 ngày'}</option>
              <option value={90}>{en ? '90 days' : '90 ngày'}</option>
            </select>
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
            <button type="button" onClick={() => void load()} className="ml-2 font-semibold underline">
              {en ? 'Retry' : 'Thử lại'}
            </button>
          </p>
        )}

        {busy && !data && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="h-20 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
            ))}
          </div>
        )}

        {data && (
          <>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {metrics.map(({ label, value, Icon, tone, alert }) => (
                <article
                  key={label}
                  className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 transition ${
                    alert
                      ? 'border-rose-200 bg-rose-50/40 dark:border-rose-900/60 dark:bg-rose-950/20'
                      : 'border-slate-100 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-800/50'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
                    <p className={`mt-1.5 text-lg font-bold tracking-tight ${alert ? 'text-rose-700 dark:text-rose-300' : 'text-slate-900 dark:text-slate-100'}`}>
                      {value}
                    </p>
                  </div>
                  <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${tone}`}>
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                </article>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {en ? 'Order lifecycle in period:' : 'Trạng thái đơn trong kỳ:'}
              </span>
              {lifecycleEntries.length ? (
                lifecycleEntries.map(([status, count]) => (
                  <span
                    key={status}
                    className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <span>{formatOrderStatus(status as never, language)}</span>
                    <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-bold text-brand-700 dark:bg-slate-900 dark:text-brand-300">
                      {count}
                    </span>
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-400">{en ? 'No orders yet' : 'Chưa có đơn'}</span>
              )}
              {busy && <span className="ml-auto text-xs text-slate-400">{en ? 'Updating…' : 'Đang cập nhật…'}</span>}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
