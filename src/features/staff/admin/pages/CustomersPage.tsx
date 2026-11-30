import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, ChevronLeft, ChevronRight, RefreshCw, Search } from 'lucide-react';
import { useApp } from '../../../../context/AppContext';
import { useStaffServices } from '../../../../services/staff/useStaffServices';
import type { AdminCustomerDetail, AdminCustomerPageResult } from '../../../../services/staff/contracts';
import { formatDateTime, formatOrderStatus, formatVnd } from '../../../../utils/formatters';

const PANEL = 'rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900';
const PAGE_SIZE = 20;

export const AdminCustomersPage = () => {
  const { customerId } = useParams();
  const { language } = useApp();
  const en = language === 'en';
  const services = useStaffServices();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [reloadVersion, setReloadVersion] = useState(0);
  const [result, setResult] = useState<AdminCustomerPageResult | null>(null);
  const [detail, setDetail] = useState<AdminCustomerDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPage(1);
      setQuery(search.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    if (customerId) {
      setDetail(null);
      void services.customers.byId(customerId).then((row) => {
        if (active) {
          setDetail(row);
          if (!row) setError(en ? 'Customer not found.' : 'Không tìm thấy khách hàng.');
        }
      }).catch(() => {
        if (active) setError(en ? 'Could not load this customer.' : 'Không tải được thông tin khách hàng.');
      }).finally(() => { if (active) setLoading(false); });
    } else {
      void services.customers.list({ query, page, pageSize: PAGE_SIZE }).then((rows) => {
        if (active) setResult(rows);
      }).catch(() => {
        if (active) setError(en ? 'Could not load customers.' : 'Không tải được danh sách khách hàng.');
      }).finally(() => { if (active) setLoading(false); });
    }
    return () => { active = false; };
  }, [services, customerId, query, page, reloadVersion, en]);

  if (customerId) {
    return (
      <main className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6 lg:p-8">
        <Link to="/staff/admin/customers" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-blue-700">
          <ArrowLeft className="size-4" />{en ? 'Back to customers' : 'Quay lại danh sách khách'}
        </Link>
        {loading ? <div className={`${PANEL} h-40 animate-pulse`} /> : error ? <div role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</div> : detail && <>
          <header><p className="text-xs font-bold uppercase tracking-[.16em] text-blue-700">RevHub / Admin / {en ? 'Customer' : 'Khách hàng'}</p><h1 className="mt-1 text-3xl font-bold">{detail.fullName || (en ? 'Unnamed customer' : 'Khách chưa có tên')}</h1><p className="mt-2 text-sm text-slate-500">{detail.phone || '—'} · {en ? 'Joined' : 'Tham gia'} {formatDateTime(detail.createdAt, language)}</p></header>
          <section className={`${PANEL} overflow-hidden`}>
            <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800"><h2 className="font-semibold">{en ? 'Orders' : 'Đơn hàng'}</h2><p className="mt-1 text-xs text-slate-500">{detail.orders.length} {en ? 'orders' : 'đơn hàng'}</p></div>
            {detail.orders.length ? <div className="divide-y divide-slate-100 dark:divide-slate-800">{detail.orders.map((order) => <Link key={order.id} to={`/staff/admin/orders/${order.id}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/50"><span><strong className="block text-sm">{order.orderCode}</strong><span className="mt-1 block text-xs text-slate-500">{formatDateTime(order.createdAt, language)} · {formatOrderStatus(order.status, language)}</span></span><span className="text-sm font-semibold">{formatVnd(order.totalAmount, language)}</span></Link>)}</div> : <p className="p-5 text-sm text-slate-500">{en ? 'No orders for this customer.' : 'Khách hàng chưa có đơn hàng.'}</p>}
          </section>
        </>}
      </main>
    );
  }

  const totalPages = Math.max(1, Math.ceil((result?.total ?? 0) / PAGE_SIZE));
  return (
    <main className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-blue-700">RevHub / Admin</p><h1 className="mt-1 text-3xl font-bold">{en ? 'Customer directory' : 'Danh sách khách hàng'}</h1><p className="mt-2 text-sm text-slate-500">{en ? 'Customer profiles and their order history.' : 'Hồ sơ khách hàng thật và lịch sử đơn hàng.'}</p></div><Link to="/staff/admin/leads" className="inline-flex min-h-10 items-center rounded-xl border border-slate-200 px-3 text-sm font-semibold dark:border-slate-700">{en ? 'CRM leads' : 'Khách tiềm năng CRM'}</Link></header>
      <div className={`${PANEL} flex flex-col gap-3 p-3 sm:flex-row`}>
        <label className="relative min-w-0 flex-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={en ? 'Search customer name or phone' : 'Tìm theo tên hoặc số điện thoại'} className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900" /></label>
        <button onClick={() => { setQuery(search.trim()); setReloadVersion((value) => value + 1); }} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold dark:border-slate-700"><RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`}/>{en ? 'Refresh' : 'Tải lại'}</button>
      </div>
      {error && <div role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}
      <section className={`${PANEL} overflow-hidden`} aria-busy={loading}>
        <div className="border-b border-slate-100 px-5 py-3 text-sm text-slate-500 dark:border-slate-800">{result?.total ?? 0} {en ? 'customers' : 'khách hàng'}</div>
        {loading && !result ? <div className="p-6 text-sm text-slate-500">{en ? 'Loading…' : 'Đang tải…'}</div> : result?.data.length ? <div className="divide-y divide-slate-100 dark:divide-slate-800">{result.data.map((customer) => <Link key={customer.id} to={`/staff/admin/customers/${customer.id}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/50"><span><strong className="block text-sm">{customer.fullName || (en ? 'Unnamed customer' : 'Khách chưa có tên')}</strong><span className="mt-1 block text-xs text-slate-500">{customer.phone || '—'} · {en ? 'Joined' : 'Tham gia'} {formatDateTime(customer.createdAt, language)}</span></span><span className="text-xs font-semibold text-blue-700">{en ? 'View orders' : 'Xem đơn hàng'} <ChevronRight className="inline size-4"/></span></Link>)}</div> : !error && <p className="p-6 text-sm text-slate-500">{en ? 'No customers found.' : 'Không tìm thấy khách hàng.'}</p>}
      </section>
      {result && totalPages > 1 && <nav aria-label={en ? 'Customer pages' : 'Trang khách hàng'} className="flex items-center justify-center gap-3"><button disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)} className="inline-flex min-h-10 items-center gap-1 rounded-lg border px-3 text-sm disabled:opacity-40"><ChevronLeft className="size-4"/>{en ? 'Previous' : 'Trước'}</button><span className="text-sm text-slate-600">{page} / {totalPages}</span><button disabled={page >= totalPages || loading} onClick={() => setPage((value) => value + 1)} className="inline-flex min-h-10 items-center gap-1 rounded-lg border px-3 text-sm disabled:opacity-40">{en ? 'Next' : 'Sau'}<ChevronRight className="size-4"/></button></nav>}
    </main>
  );
};
