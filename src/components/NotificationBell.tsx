import { useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import { Link } from 'react-router';
import { api } from '../services/apiClient';
import { useApp } from '../context/AppContext';

type Notification = { id: string; title: string; body: string; entity_type?: string; entity_id?: string; created_at: string; read_at: string | null };

export function NotificationBell() {
  const { role, currentUser } = useApp();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);

  const load = async () => {
    if (role === 'GUEST' && !currentUser?.id) {
      setItems([]);
      setUnread(0);
      setError('');
      return;
    }
    try {
      const result = await api<{ data: Notification[]; unread: number }>('/notifications?pageSize=10');
      setItems(result.data);
      setUnread(result.unread);
      setError('');
    } catch {
      setError('Không tải được thông báo');
    }
  };

  useEffect(() => {
    setItems([]);
    setUnread(0);
    setError('');
    void load();
  }, [currentUser?.id, role]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open]);

  const markRead = async (item: Notification) => {
    if (!item.read_at) {
      const now = new Date().toISOString();
      setItems((prev) => prev.map((entry) => (entry.id === item.id ? { ...entry, read_at: now } : entry)));
      setUnread((n) => Math.max(0, n - 1));
      try {
        await api(`/notifications/${item.id}/read`, { method: 'PATCH' });
      } catch {
        void load();
      }
    }
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => { setOpen((value) => !value); void load(); }}
        aria-label={`Thông báo${unread ? `, ${unread} chưa đọc` : ''}`}
        className="relative grid size-10 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        <Bell className="size-4" />
        {unread > 0 && <span className="absolute right-0 top-0 grid min-w-4 place-items-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">{unread > 99 ? '99+' : unread}</span>}
      </button>
      {open && (
        <section className="absolute right-0 top-12 z-50 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900">
          <h2 className="mb-2 font-semibold">Thông báo</h2>
          {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
          {!items.length && !error && <p className="py-4 text-sm text-slate-500">Chưa có thông báo</p>}
          <ul className="max-h-80 space-y-1 overflow-y-auto">
            {items.map((item) => {
              const orderPath = role === 'ADMIN' ? `/staff/admin/orders/${item.entity_id}` : role === 'SALE' ? `/staff/seller/orders/${item.entity_id}` : `/orders/${item.entity_id}`;
              const href = item.entity_type === 'ORDER' && item.entity_id ? orderPath : role === 'ADMIN' ? '/staff/admin/refunds' : role === 'SALE' ? '/staff/seller/today' : '/account';
              return (
                <li key={item.id}>
                  <Link
                    to={href}
                    onClick={() => void markRead(item)}
                    className={`block rounded-lg p-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800 ${item.read_at ? 'opacity-70' : 'font-semibold'}`}
                  >
                    <span>{item.title}</span>
                    <span className="mt-1 block text-xs font-normal text-slate-500">{item.body}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
