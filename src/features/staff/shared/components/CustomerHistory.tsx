import { Phone } from 'lucide-react';
import { formatDateTime } from '../../../../utils/formatters';
import type { CrmLead, FollowUpTask } from '../../../../types';
import { getStatusName, type StaffRow } from '../staffLabels';

export const CustomerHistory = ({
  rows,
  customerId,
  language,
}: {
  rows: StaffRow[];
  customerId: string;
  language: 'vi' | 'en';
}) => {
  const en = language === 'en';
  const lead = rows.find(
    (row): row is CrmLead => 'relatedOrderIds' in row && row.id === customerId
  );
  const tasks = rows.filter((row): row is FollowUpTask => 'dueAt' in row);

  return (
    <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <p className="text-xs font-bold uppercase tracking-[.14em] text-brand-700 dark:text-brand-300">
        {en ? 'Contact record' : 'Thông tin liên hệ'}
      </p>
      <h2 className="mt-1 text-xl font-bold">
        {lead?.name ?? (en ? 'Customer not found' : 'Không tìm thấy khách hàng')}
      </h2>

      {lead && (
        <>
          <a
            className="mt-1 inline-flex items-center gap-2 text-sm text-slate-500"
            href={`tel:${lead.phone}`}
          >
            <Phone className="size-4" />
            {lead.phone}
          </a>
          <p className="mt-3 text-sm text-slate-500">
            {en ? 'Assigned order references' : 'Mã đơn được liên kết'}:{' '}
            {lead.relatedOrderIds.join(', ') || '—'}
          </p>
          {lead.notes && (
            <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700 whitespace-pre-line dark:bg-slate-800 dark:text-slate-200">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {en ? 'Seller notes' : 'Ghi chú chăm sóc'}
              </p>
              <p className="mt-1">{lead.notes}</p>
            </div>
          )}
        </>
      )}

      <h3 className="mt-6 font-semibold">
        {en ? 'Follow-up history' : 'Lịch sử chăm sóc'}
      </h3>

      <div className="mt-3 space-y-2">
        {tasks.length ? (
          tasks.map((task) => (
            <article
              key={task.id}
              className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800"
            >
              <p className="text-sm font-medium">{task.description}</p>
              <p className="mt-1 text-xs text-slate-500">
                {formatDateTime(task.dueAt, language)} · {getStatusName(task.status, en)}
                {task.lastOutcome ? ` · ${getStatusName(task.lastOutcome, en)}` : ''}
              </p>
            </article>
          ))
        ) : (
          <p className="text-sm text-slate-500">
            {en ? 'No follow-up history.' : 'Chưa có lịch sử chăm sóc.'}
          </p>
        )}
      </div>
    </section>
  );
};
