import { formatDateTime, formatOrderStatus } from '../../../../utils/formatters';
import type { OrderBooking } from '../../../../types';
import { PANEL_STYLE } from '../staffLabels';

export const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className={`${PANEL_STYLE} p-4`}>
    <p className="text-xs font-semibold text-slate-500">{label}</p>
    <p className="mt-2 text-xl font-bold tracking-tight">{value}</p>
  </div>
);

export const OrderProgress = ({
  status,
  language,
  createdAt,
}: {
  status: OrderBooking['status'];
  language: 'vi' | 'en';
  createdAt: string;
}) => {
  const en = language === 'en';
  const steps: OrderBooking['status'][] = [
    'PENDING',
    'DEPOSITED',
    'DOCS_PROCESSING',
    'READY_FOR_HANDOVER',
    'COMPLETED',
  ];
  const currentIndex = steps.indexOf(status);

  return (
    <section className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
      <h3 className="font-semibold">
        {en ? 'Order progress · demo' : 'Tiến độ đơn · demo'}
      </h3>
      <p className="mt-1 text-xs text-slate-500">
        {en
          ? 'Current workflow state; intermediate event timestamps are not stored.'
          : 'Trạng thái quy trình hiện tại; prototype chưa lưu thời gian từng bước.'}
      </p>

      <ol className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {steps.map((step, index) => {
          const complete = currentIndex >= 0 && index <= currentIndex;
          return (
            <li
              key={step}
              className={`rounded-xl px-3 py-2 text-xs ${
                complete
                  ? 'bg-brand-50 font-semibold text-brand-800 dark:bg-brand-950 dark:text-brand-200'
                  : 'bg-slate-50 text-slate-500 dark:bg-slate-800'
              }`}
            >
              <span className="block">{formatOrderStatus(step, language)}</span>
              {index === 0 && (
                <span className="mt-1 block text-[10px] font-normal opacity-80">
                  {formatDateTime(createdAt, language)}
                </span>
              )}
            </li>
          );
        })}

        {status === 'CANCELLED' && (
          <li className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 dark:bg-rose-950 dark:text-rose-200">
            {formatOrderStatus(status, language)}
          </li>
        )}
      </ol>
    </section>
  );
};
