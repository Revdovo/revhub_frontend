import { useCallback, useEffect, useState } from 'react';
import { Phone } from 'lucide-react';
import { api } from '../../../../services/apiClient';
import { useApp } from '../../../../context/AppContext';
import { StatusBadge } from '../../../../components/ui/StatusBadge';
import { ConfirmDialog } from '../../../../components/ui/ConfirmDialog';

type RideStatus = 'PENDING' | 'CONTACTED' | 'CLOSED';

type RideRequest = {
  id: string;
  contact_name: string;
  contact_phone: string;
  preferred_showroom: string | null;
  preferred_time_window: string;
  status: RideStatus;
  staff_note: string | null;
  created_at: string;
};

const STATUS_TABS: Array<{ value: string; vi: string; en: string }> = [
  { value: '', vi: 'Tất cả trạng thái', en: 'All statuses' },
  { value: 'PENDING', vi: 'Chờ xử lý', en: 'Pending' },
  { value: 'CONTACTED', vi: 'Đã liên hệ', en: 'Contacted' },
  { value: 'CLOSED', vi: 'Đã đóng', en: 'Closed' },
];

const STATUS_TONE: Record<RideStatus, 'warning' | 'info' | 'neutral'> = {
  PENDING: 'warning',
  CONTACTED: 'info',
  CLOSED: 'neutral',
};

const STATUS_LABELS: Record<RideStatus, { vi: string; en: string }> = {
  PENDING: { vi: 'Chờ xử lý', en: 'Pending' },
  CONTACTED: { vi: 'Đã liên hệ', en: 'Contacted' },
  CLOSED: { vi: 'Đã đóng', en: 'Closed' },
};

export function TestRideRequestsPage() {
  const { language } = useApp();
  const en = language === 'en';
  const [items, setItems] = useState<RideRequest[]>([]);
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const pageSize = 20;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [closeTarget, setCloseTarget] = useState<RideRequest | null>(null);

  const load = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (status) query.set('status', status);
      const result = await api<{ items: RideRequest[]; total?: number }>(`/staff/test-ride-requests?${query}`);
      setItems(result.items);
      setTotal(typeof result.total === 'number' ? result.total : result.items.length);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : en
            ? 'Could not load test ride requests.'
            : 'Không tải được yêu cầu lái thử.'
      );
    } finally {
      setBusy(false);
    }
  }, [status, page, en]);

  useEffect(() => {
    void load();
  }, [load]);

  const update = async (item: RideRequest, next: 'CONTACTED' | 'CLOSED') => {
    setBusy(true);
    setError('');
    try {
      await api(`/staff/test-ride-requests/${item.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next, note: (notes[item.id] ?? item.staff_note ?? '').trim() }),
      });
      setCloseTarget(null);
      await load();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : en
            ? 'Could not update request.'
            : 'Không cập nhật được yêu cầu.'
      );
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-700 dark:text-brand-300">
            RevHub / Admin
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {en ? 'Test ride requests' : 'Yêu cầu lái thử'}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {en
              ? 'Contact customers and update intake status.'
              : 'Liên hệ khách và cập nhật trạng thái tiếp nhận.'}
          </p>
        </div>

        <div
          role="tablist"
          aria-label={en ? 'Filter status' : 'Lọc trạng thái'}
          className="flex flex-wrap gap-1.5"
        >
          {STATUS_TABS.map((tab) => {
            const active = status === tab.value;
            return (
              <button
                key={tab.value || 'ALL'}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => { setStatus(tab.value); setPage(1); }}
                className={`min-h-9 rounded-full px-3.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-brand-700 text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {en ? tab.en : tab.vi}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {error}
          <button type="button" onClick={() => void load()} className="ml-3 font-semibold underline">
            {en ? 'Retry' : 'Thử lại'}
          </button>
        </p>
      )}

      {busy && <p className="py-4 text-sm text-slate-500 dark:text-slate-400">{en ? 'Loading…' : 'Đang tải…'}</p>}

      {!busy && !items.length && (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          {en ? 'No matching requests.' : 'Không có yêu cầu phù hợp.'}
        </div>
      )}

      <div className="mt-4 space-y-3">
        {items.map((item) => (
          <article
            key={item.id}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="flex flex-wrap items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
                  <span>{item.contact_name}</span>
                  <span className="text-slate-400">·</span>
                  <a
                    className="inline-flex items-center gap-1 text-brand-700 underline dark:text-brand-300"
                    href={`tel:${item.contact_phone}`}
                  >
                    <Phone className="size-3.5" aria-hidden="true" />
                    {item.contact_phone}
                  </a>
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  {item.preferred_time_window}
                  {item.preferred_showroom ? ` · ${item.preferred_showroom}` : ''}
                </p>
              </div>
              <StatusBadge tone={STATUS_TONE[item.status]}>
                {STATUS_LABELS[item.status]?.[en ? 'en' : 'vi'] ?? item.status}
              </StatusBadge>
            </div>

            <textarea
              aria-label={en ? 'Staff note' : 'Ghi chú nhân viên'}
              maxLength={1000}
              disabled={item.status === 'CLOSED' || busy}
              value={notes[item.id] ?? item.staff_note ?? ''}
              onChange={(e) => setNotes((prev) => ({ ...prev, [item.id]: e.target.value }))}
              placeholder={en ? 'Contact note' : 'Ghi chú liên hệ'}
              className="mt-3 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 disabled:bg-slate-50 disabled:text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-brand-900 dark:disabled:bg-slate-800/60"
            />

            <div className="mt-3 flex flex-wrap gap-2">
              {item.status === 'PENDING' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void update(item, 'CONTACTED')}
                  className="rounded-xl bg-brand-700 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-brand-800 disabled:opacity-50"
                >
                  {en ? 'Mark as contacted' : 'Đánh dấu đã liên hệ'}
                </button>
              )}
              {item.status !== 'CLOSED' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setCloseTarget(item)}
                  className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {en ? 'Close request' : 'Đóng yêu cầu'}
                </button>
              )}
            </div>
          </article>
        ))}
      </div>

      {total > pageSize && (
        <div className="mt-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>
            {en ? `Page ${page} / ${Math.ceil(total / pageSize)}` : `Trang ${page} / ${Math.ceil(total / pageSize)}`}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy || page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
            >
              {en ? 'Previous' : 'Trước'}
            </button>
            <button
              type="button"
              disabled={busy || page >= Math.ceil(total / pageSize)}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
            >
              {en ? 'Next' : 'Sau'}
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(closeTarget)}
        title={en ? 'Close this test ride request?' : 'Đóng yêu cầu lái thử này?'}
        description={
          closeTarget
            ? en
              ? `Close test ride request from ${closeTarget.contact_name} (${closeTarget.contact_phone}).`
              : `Đóng yêu cầu lái thử của ${closeTarget.contact_name} (${closeTarget.contact_phone}).`
            : ''
        }
        confirmLabel={en ? 'Close request' : 'Đóng yêu cầu'}
        cancelLabel={en ? 'Cancel' : 'Quay lại'}
        danger
        busy={busy}
        onConfirm={() => {
          if (closeTarget) void update(closeTarget, 'CLOSED');
        }}
        onCancel={() => setCloseTarget(null)}
      />
    </div>
  );
}
