import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../../../services/apiClient';
import { useApp } from '../../../../context/AppContext';
import { formatVnd } from '../../../../utils/formatters';
import { StatusBadge } from '../../../../components/ui/StatusBadge';
import { ConfirmDialog } from '../../../../components/ui/ConfirmDialog';

type RefundStatus = 'PENDING' | 'PROCESSING' | 'REFUNDED' | 'REJECTED' | 'FAILED';

type RefundRequest = {
  id: string;
  order_id: string;
  buyer_id: string;
  amount: number;
  reason: string;
  status: RefundStatus;
  provider_status?: string | null;
  failure_reason?: string | null;
  created_at: string;
  order?: { order_code: string; status: string; assigned_seller_id: string | null };
};

const STATUS_TABS: Array<{ value: string; vi: string; en: string }> = [
  { value: 'PENDING', vi: 'Chờ duyệt', en: 'Pending' },
  { value: 'PROCESSING', vi: 'Đang xử lý', en: 'Processing' },
  { value: 'FAILED', vi: 'Lỗi', en: 'Failed' },
  { value: 'REFUNDED', vi: 'Đã hoàn', en: 'Refunded' },
  { value: 'REJECTED', vi: 'Từ chối', en: 'Rejected' },
  { value: '', vi: 'Tất cả', en: 'All' },
];

const STATUS_TONE: Record<RefundStatus, 'warning' | 'info' | 'success' | 'danger' | 'neutral'> = {
  PENDING: 'warning',
  PROCESSING: 'info',
  REFUNDED: 'success',
  FAILED: 'danger',
  REJECTED: 'neutral',
};

const STATUS_LABELS: Record<RefundStatus, { vi: string; en: string }> = {
  PENDING: { vi: 'Chờ duyệt', en: 'Pending' },
  PROCESSING: { vi: 'Đang xử lý', en: 'Processing' },
  REFUNDED: { vi: 'Đã hoàn tiền', en: 'Refunded' },
  FAILED: { vi: 'Hoàn tiền lỗi', en: 'Failed' },
  REJECTED: { vi: 'Đã từ chối', en: 'Rejected' },
};

export function RefundRequestsPage() {
  const { language } = useApp();
  const en = language === 'en';
  const [items, setItems] = useState<RefundRequest[]>([]);
  const [status, setStatus] = useState('PENDING');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const pageSize = 20;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reason, setReason] = useState<Record<string, string>>({});
  const [confirmAction, setConfirmAction] = useState<{ item: RefundRequest; decision: 'APPROVED' | 'REJECTED' } | null>(null);

  const load = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      const q = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (status) q.set('status', status);
      const r = await api<{ data: RefundRequest[]; total?: number }>(`/admin/refund-requests?${q}`);
      setItems(r.data);
      setTotal(typeof r.total === 'number' ? r.total : r.data.length);
    } catch (e) {
      setError(e instanceof Error ? e.message : en ? 'Could not load refund requests.' : 'Không tải được yêu cầu hoàn cọc.');
    } finally {
      setBusy(false);
    }
  }, [status, page, en]);

  useEffect(() => {
    void load();
  }, [load]);

  const decide = async (item: RefundRequest, decision: 'APPROVED' | 'REJECTED') => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api(`/admin/refund-requests/${item.id}/decision`, {
        method: 'PATCH',
        body: JSON.stringify({ decision, reason: (reason[item.id] ?? '').trim() }),
      });
      setNotice(
        decision === 'APPROVED'
          ? (en ? 'Stripe refund approved and queued.' : 'Đã duyệt hoàn cọc qua Stripe.')
          : (en ? 'Refund request rejected.' : 'Đã từ chối yêu cầu hoàn cọc.')
      );
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : en ? 'Could not update request.' : 'Không cập nhật được yêu cầu.');
      setBusy(false);
    } finally {
      setConfirmAction(null);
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
            {en ? 'Deposit refund requests' : 'Yêu cầu hoàn cọc'}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {en
              ? 'Supports verified Stripe and dealership deposits. Orders and VINs are released after refund confirmation.'
              : 'Hỗ trợ hoàn tiền cọc Stripe và cọc thu tại đại lý. Đơn và VIN chỉ được hủy sau khi xác nhận hoàn cọc.'}
          </p>
        </div>

        <div role="tablist" aria-label={en ? 'Filter refund status' : 'Lọc trạng thái hoàn cọc'} className="flex flex-wrap gap-1.5">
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

      {notice && (
        <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
          {notice}
        </p>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
          {error}
          <button type="button" onClick={() => void load()} className="ml-3 font-semibold underline">
            {en ? 'Retry' : 'Thử lại'}
          </button>
        </p>
      )}

      {busy && <p className="py-4 text-sm text-slate-500">{en ? 'Loading…' : 'Đang tải…'}</p>}

      {!busy && !items.length && (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          {en ? 'No refund requests.' : 'Không có yêu cầu.'}
        </div>
      )}

      <div className="mt-4 space-y-3">
        {items.map((item) => (
          <article
            key={item.id}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-bold text-slate-900 dark:text-slate-100">
                    {item.order?.order_code ?? item.order_id} · {formatVnd(Number(item.amount), language)}
                  </h2>
                  <StatusBadge tone={STATUS_TONE[item.status]}>
                    {STATUS_LABELS[item.status]?.[en ? 'en' : 'vi'] ?? item.status}
                  </StatusBadge>
                  {item.reason.startsWith('[Seller yêu cầu]') && (
                    <StatusBadge tone="info">{en ? 'From Seller' : 'Seller gửi'}</StatusBadge>
                  )}
                  {item.reason.startsWith('[Admin yêu cầu]') && (
                    <StatusBadge tone="neutral">{en ? 'From Admin' : 'Admin gửi'}</StatusBadge>
                  )}
                </div>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">{item.reason}</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {new Date(item.created_at).toLocaleString(en ? 'en-US' : 'vi-VN')}
                  {item.provider_status ? ` · Stripe: ${item.provider_status}` : ''}
                </p>
                {item.failure_reason && (
                  <p className="mt-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                    {item.failure_reason}
                  </p>
                )}
              </div>

              <Link
                className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300"
                to={`/staff/admin/orders/${item.order_id}`}
              >
                {en ? 'Open order' : 'Mở đơn hàng'}
              </Link>
            </div>

            {item.status === 'PENDING' && (
              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <input
                  aria-label={en ? 'Rejection reason' : 'Lý do từ chối'}
                  maxLength={1000}
                  value={reason[item.id] ?? ''}
                  onChange={(e) => setReason((old) => ({ ...old, [item.id]: e.target.value }))}
                  placeholder={en ? 'Rejection reason (required to reject)' : 'Lý do từ chối (bắt buộc nếu từ chối)'}
                  className="min-w-60 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmAction({ item, decision: 'APPROVED' })}
                  className="rounded-xl bg-brand-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-800 disabled:opacity-50"
                >
                  {en ? 'Approve & refund Stripe' : 'Duyệt và hoàn Stripe'}
                </button>
                <button
                  type="button"
                  disabled={busy || (reason[item.id] ?? '').trim().length < 3}
                  onClick={() => setConfirmAction({ item, decision: 'REJECTED' })}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {en ? 'Reject' : 'Từ chối'}
                </button>
              </div>
            )}

            {['PROCESSING', 'FAILED'].includes(item.status) && (
              <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmAction({ item, decision: 'APPROVED' })}
                  className="rounded-xl bg-brand-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-800 disabled:opacity-50"
                >
                  {en ? 'Retry reconciliation / same key' : 'Thử đối soát / gửi lại cùng khóa'}
                </button>
              </div>
            )}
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
        open={Boolean(confirmAction)}
        title={
          confirmAction?.decision === 'REJECTED'
            ? (en ? 'Reject deposit refund request?' : 'Từ chối yêu cầu hoàn cọc?')
            : (en ? 'Confirm Stripe deposit refund' : 'Xác nhận hoàn cọc qua Stripe')
        }
        description={
          confirmAction
            ? confirmAction.decision === 'REJECTED'
              ? (en
                  ? `Reject refund request for order ${confirmAction.item.order?.order_code ?? confirmAction.item.order_id} with reason: "${(reason[confirmAction.item.id] ?? '').trim()}"?`
                  : `Từ chối yêu cầu hoàn cọc của đơn ${confirmAction.item.order?.order_code ?? confirmAction.item.order_id} với lý do: "${(reason[confirmAction.item.id] ?? '').trim()}"?`)
              : (en
                  ? `Refund ${formatVnd(Number(confirmAction.item.amount), 'en')} for order ${confirmAction.item.order?.order_code ?? confirmAction.item.order_id}? Stripe deposits are refunded automatically; dealership deposits will be marked refunded and cancel the order.`
                  : `Hoàn ${formatVnd(Number(confirmAction.item.amount), 'vi')} cho đơn ${confirmAction.item.order?.order_code ?? confirmAction.item.order_id}? Cọc Stripe sẽ được hoàn tự động; cọc tại đại lý sẽ được xác nhận hoàn và hủy đơn.`)
            : ''
        }
        confirmLabel={
          confirmAction?.decision === 'REJECTED'
            ? (en ? 'Reject request' : 'Xác nhận từ chối')
            : (en ? 'Confirm refund' : 'Xác nhận hoàn tiền')
        }
        cancelLabel={en ? 'Cancel' : 'Hủy'}
        danger={confirmAction?.decision === 'REJECTED'}
        busy={busy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction) void decide(confirmAction.item, confirmAction.decision);
        }}
      />
    </div>
  );
}
