import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useApp } from '../../../context/AppContext';
import { useCustomerServices } from '../../../services/customer/useCustomerServices';

export const LocalPaymentDemoPage = () => {
  const { orderId = '' } = useParams();
  const { language } = useApp();
  const en = language === 'en';
  const services = useCustomerServices();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const finish = async (result: 'success' | 'cancel') => {
    setPending(true); setError('');
    try {
      await services.payments.completeLocalDemo(orderId, result);
      navigate(`/orders/${orderId}`, { replace: true, state: { demoResult: result } });
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message.trim() : '';
      setError(
        msg || (en ? 'Local payment mode is unavailable. Check the backend demo configuration.' : 'Chế độ thanh toán local hiện không khả dụng. Hãy kiểm tra cấu hình demo backend.')
      );
    } finally { setPending(false); }
  };
  return <main className="mx-auto max-w-xl px-4 py-12 text-slate-900 dark:text-slate-100">
    <section className="rounded-2xl border border-amber-300 bg-amber-50 p-6 dark:bg-amber-950/30">
      <p className="text-xs font-bold uppercase tracking-wider text-amber-800">{en ? 'Local payment simulation' : 'Mô phỏng thanh toán local'}</p>
      <h1 className="mt-2 text-2xl font-bold">{en ? 'Test the deposit flow' : 'Kiểm tra luồng thanh toán cọc'}</h1>
      <p className="mt-3 text-sm leading-6">{en ? 'This mode does not contact Stripe. The backend demo verification flag controls whether the success action is accepted.' : 'Chế độ này không gọi Stripe. Cờ xác minh demo phía backend quyết định có chấp nhận thao tác thành công hay không.'}</p>
      {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" disabled={pending} onClick={() => void finish('success')} className="h-11 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white disabled:opacity-50">{en ? 'Simulate payment success' : 'Mô phỏng thanh toán thành công'}</button>
        <button type="button" disabled={pending} onClick={() => void finish('cancel')} className="h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold disabled:opacity-50">{en ? 'Cancel payment' : 'Hủy thanh toán'}</button>
      </div>
      <Link to={`/orders/${orderId}`} className="mt-5 inline-block text-sm text-blue-700 underline">{en ? 'Return to order' : 'Quay lại đơn hàng'}</Link>
    </section>
  </main>;
};
