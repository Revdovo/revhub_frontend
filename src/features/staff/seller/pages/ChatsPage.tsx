import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, Check, MessageCircle, Package, RefreshCw, Send, UserRound } from 'lucide-react';
import { staffChatServices, type StaffChatConversation, type StaffChatDetail, type StaffChatMessage, type StaffChatProduct } from '../../../../services/staff/chatServices';
import { formatVnd } from '../../../../utils/formatters';
import { ApiError, streamApiEvents } from '../../../../services/apiClient';
import { parseMessageContent } from '../../../chatbot/xmlParser';
import { useApp } from '../../../../context/AppContext';
import { ConfirmDialog } from '../../../../components/ui/ConfirmDialog';

const formatTime = (value?: string, en = false) => value ? new Date(value).toLocaleString(en ? 'en-US' : 'vi-VN') : '';

export function SellerChatsPage() {
  const { language } = useApp();
  const en = language === 'en';
  const [inbox, setInbox] = useState<StaffChatConversation[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [detail, setDetail] = useState<StaffChatDetail | null>(null);
  const [products, setProducts] = useState<StaffChatProduct[]>([]);
  const [productSearch, setProductSearch] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const detailReqSeqRef = useRef(0);
  const sendingRef = useRef(false);
  const [confirmAction, setConfirmAction] = useState<'return' | 'close' | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;

  const loadInbox = useCallback(async () => {
    try {
      const rows = await staffChatServices.list();
      setInbox(rows);
      setSelectedId((current) => current && rows.some((row) => row.id === current) ? current : rows[0]?.id || '');
      setError('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : en ? 'Could not load inbox.' : 'Không tải được hộp thư.'); }
    finally { setLoading(false); }
  }, [en]);

  const loadConversation = useCallback(async (id: string) => {
    const seq = ++detailReqSeqRef.current;
    try {
      const result = await staffChatServices.detail(id);
      if (seq !== detailReqSeqRef.current || selectedIdRef.current !== id) return;
      setDetail(result);
      setError('');
    }
    catch (cause) {
      if (seq === detailReqSeqRef.current && selectedIdRef.current === id) {
        setError(cause instanceof Error ? cause.message : en ? 'Could not load conversation.' : 'Không tải được hội thoại.');
      }
    }
  }, [en]);

  useEffect(() => {
    let stopped = false;
    let controller: AbortController | undefined;
    void loadInbox();
    const connect = async () => {
      while (!stopped) {
        controller = new AbortController();
        try {
          await streamApiEvents('/staff/chats/events', controller.signal, (event) => {
            if (event.type === 'heartbeat') return;
            void loadInbox();
            const currentId = selectedIdRef.current;
            if (currentId && event.conversationId === currentId) void loadConversation(currentId);
          }, () => void loadInbox());
        } catch (cause) {
          if (cause instanceof ApiError && [401, 403, 404].includes(cause.status)) {
            if (!stopped) setError(cause.message);
            break;
          }
        }
        if (!stopped) await new Promise((resolve) => window.setTimeout(resolve, 1200));
      }
    };
    void connect();
    return () => { stopped = true; controller?.abort(); };
  }, [loadInbox, loadConversation]);

  useEffect(() => {
    if (!selectedId) { setDetail(null); return; }
    let active = true;
    let controller: AbortController | undefined;
    const refresh = async () => { try { await loadConversation(selectedId); } catch (cause) { if (active) setError(cause instanceof Error ? cause.message : en ? 'Could not load conversation.' : 'Không tải được hội thoại.'); } };
    void refresh();
    const connect = async () => {
      while (active) {
        controller = new AbortController();
        try {
          await streamApiEvents(`/staff/chats/${encodeURIComponent(selectedId)}/events`, controller.signal, (event) => {
            if (event.type === 'heartbeat') return;
            void refresh();
          }, () => void refresh());
        } catch (cause) {
          if (cause instanceof ApiError && [401, 403, 404].includes(cause.status)) {
            if (active) setError(cause.message);
            break;
          }
        }
        if (active) await new Promise((resolve) => window.setTimeout(resolve, 1200));
      }
    };
    void connect();
    return () => { active = false; controller?.abort(); };
  }, [selectedId, loadConversation, en]);

  useEffect(() => { void staffChatServices.products(productSearch).then(setProducts).catch(() => setProducts([])); }, [productSearch]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [detail?.messages.length]);

  const mutate = async (targetId: string, action: () => Promise<unknown>) => {
    if (!targetId || busy || sendingRef.current) return;
    sendingRef.current = true;
    setBusy(true); setError('');
    try {
      const result = await action() as { status?: string };
      setConfirmAction(null);
      if (result?.status === 'AI_ACTIVE' || result?.status === 'CLOSED') { setSelectedId(''); setDetail(null); await loadInbox(); }
      else { await loadConversation(targetId); await loadInbox(); }
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : en ? 'Action failed.' : 'Thao tác chưa hoàn tất.'); await loadInbox(); }
    finally { sendingRef.current = false; setBusy(false); }
  };

  const send = async (event: FormEvent) => {
    event.preventDefault(); const trimmed = message.trim(); const targetId = detail?.id;
    if (!trimmed || !targetId || targetId !== selectedId || busy || sendingRef.current) return;
    sendingRef.current = true;
    setBusy(true); setError('');
    try { await staffChatServices.reply(targetId, trimmed); setMessage(''); await loadConversation(targetId); await loadInbox(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : en ? 'Could not send message.' : 'Không gửi được tin nhắn.'); }
    finally { sendingRef.current = false; setBusy(false); }
  };

  const renderMessage = (item: StaffChatMessage) => {
    if (item.sender === 'SYSTEM') return <div key={item.id} className="my-3 text-center text-xs text-slate-500">{item.message}</div>;
    const content = parseMessageContent(item.message, item.card);
    const mine = item.sender === 'SELLER';
    return <div key={item.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div className={mine
        ? 'max-w-[78%] rounded-2xl rounded-br-md bg-brand-700 px-4 py-3 text-white'
        : item.sender === 'AI'
          ? 'max-w-[78%] rounded-2xl rounded-bl-md bg-indigo-50 px-4 py-3 text-slate-800 dark:bg-indigo-950/50 dark:text-slate-100'
          : 'max-w-[78%] rounded-2xl rounded-bl-md bg-white px-4 py-3 text-slate-800 shadow-sm dark:bg-slate-800 dark:text-slate-100'}>
        <div className="mb-1 text-[10px] font-semibold opacity-70">{mine ? (en ? 'You · Seller' : 'Bạn · Seller') : item.sender === 'AI' ? (en ? 'AI Assistant' : 'Trợ lý AI') : (en ? 'Customer' : 'Khách hàng')}</div>
        {content.text && <p className="whitespace-pre-wrap text-sm leading-5">{content.text}</p>}
        {content.card && (
          <div className={mine
            ? 'mt-2 rounded-xl border border-white/20 bg-white/10 p-3'
            : 'mt-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900'}>
            <div className="font-semibold">{content.card.name}</div>
            {content.card.price ? <div className="mt-1 text-xs">{formatVnd(content.card.price, language)}</div> : null}
            <Link
              className="mt-2 inline-block text-xs font-semibold underline"
              to={'/products/' + encodeURIComponent(content.card.productModelId)}
            >
              {en ? 'Open product page' : 'Mở trang sản phẩm'}
            </Link>
          </div>
        )}
        {content.recommendations && content.recommendations.length > 0 && (
          <div className="mt-2 space-y-2 border-t border-slate-200/50 pt-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Xe gợi ý ({content.recommendations.length}):</div>
            {content.recommendations.map((rec) => (
              <div key={rec.productModelId || rec.name} className="rounded-lg border border-slate-200 bg-white p-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
                <div className="font-semibold">{rec.name}</div>
                {rec.price ? <div className="text-blue-600 dark:text-blue-400">{formatVnd(rec.price)}</div> : null}
                {rec.reason && <div className="mt-0.5 text-[11px] text-slate-500">{rec.reason}</div>}
              </div>
            ))}
          </div>
        )}
        <div className="mt-1 text-right text-[10px] opacity-60">{formatTime(item.created_at, en)}</div>
      </div>
    </div>;
  };

  return <div className="h-full p-4 md:p-6">
    <div className="mb-4 flex items-center gap-3"><div className="grid size-10 place-items-center rounded-xl bg-brand-100 text-brand-800 dark:bg-brand-950 dark:text-brand-200"><MessageCircle size={20} /></div><div><h1 className="text-xl font-bold">{en ? 'Customer conversations' : 'Hội thoại khách hàng'}</h1><p className="text-sm text-slate-500">{en ? 'Claim waiting chats, review AI history and assist customers directly.' : 'Nhận tư vấn đang chờ, xem lịch sử AI và hỗ trợ khách trực tiếp.'}</p></div></div>
    {error && <div role="alert" className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{error}</div>}
    <div className="grid h-[calc(100%-4rem)] min-h-[420px] grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 md:grid-cols-[300px_minmax(0,1fr)]">
      <aside className={`${mobileShowChat ? 'hidden md:flex' : 'flex'} min-h-0 flex-col border-b border-slate-200 dark:border-slate-800 md:border-b-0 md:border-r`}>
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800"><h2 className="font-semibold">{en ? 'Inbox' : 'Hộp thư'}</h2><button onClick={() => void loadInbox()} aria-label={en ? 'Reload inbox' : 'Tải lại hộp thư'} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /></button></div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {loading ? <div className="p-5 text-sm text-slate-500">{en ? 'Loading conversations…' : 'Đang tải hội thoại…'}</div> : inbox.length === 0 ? <div className="p-5 text-sm text-slate-500">{en ? 'No waiting or assigned conversations yet.' : 'Chưa có cuộc trò chuyện nào đang chờ hoặc được giao.'}</div> : inbox.map((item) => <button key={item.id} onClick={() => { if (item.id !== selectedId) { setDetail(null); setMessage(''); setConfirmAction(null); } setSelectedId(item.id); setMobileShowChat(true); }} className={`w-full border-b border-slate-100 p-4 text-left hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/70 ${item.id === selectedId ? 'bg-brand-50 dark:bg-brand-950/40' : ''}`}>
            <div className="flex items-center justify-between gap-2"><span className="truncate text-sm font-semibold">{en ? 'Customer' : 'Khách tư vấn'} · {item.id.slice(0, 8)}</span><span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${item.status === 'WAITING_FOR_SELLER' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'}`}>{item.status === 'WAITING_FOR_SELLER' ? (en ? 'Waiting' : 'Đang chờ') : (en ? 'Active' : 'Đang chat')}</span></div>
            <p className="mt-1 truncate text-xs text-slate-500">{(() => {
              const preview = parseMessageContent(item.lastMessage?.message ?? '', item.lastMessage?.card);
              return preview.text || (preview.card ? `${en ? 'Sent card' : 'Đã gửi card'}: ${preview.card.name}` : (preview.recommendations?.[0] ? `${en ? 'Suggested' : 'Gợi ý'}: ${preview.recommendations[0].name}` : (en ? 'No messages yet' : 'Chưa có tin nhắn')));
            })()}</p><p className="mt-1 text-[10px] text-slate-400">{item.assignedSellerName ? `${en ? 'Assigned' : 'Phụ trách'}: ${item.assignedSellerName} · ` : ''}{formatTime(item.updatedAt, en)}</p>
          </button>)}
        </div>
      </aside>

      {!detail ? <div className={`${mobileShowChat ? 'grid' : 'hidden md:grid'} place-items-center text-sm text-slate-500`}><div className="text-center"><UserRound className="mx-auto mb-2" /><p>{en ? 'Select a conversation to view history.' : 'Chọn một hội thoại để xem lịch sử.'}</p></div></div> : <section className={`${mobileShowChat ? 'flex' : 'hidden md:flex'} min-h-0 flex-col`}>
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800"><div className="flex items-center gap-2"><button type="button" onClick={() => setMobileShowChat(false)} aria-label={en ? 'Back to inbox' : 'Quay lại hộp thư'} className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 md:hidden dark:border-slate-700 dark:text-slate-300"><ArrowLeft size={16} /></button><div><h2 className="font-semibold">{en ? 'Customer' : 'Khách tư vấn'} · {detail.id.slice(0, 8)}</h2><p className="text-xs text-slate-500">{en ? 'Account chats are saved for review; legacy guest sessions expire after 90 days.' : 'Chat gắn với tài khoản được lưu để khách xem lại; phiên cũ chưa gắn tài khoản hết hạn sau 90 ngày.'}</p></div></div><div className="flex flex-wrap gap-2">
          {detail.status === 'WAITING_FOR_SELLER' && <button disabled={busy} onClick={() => void mutate(detail.id, () => staffChatServices.claim(detail.id))} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-800 disabled:opacity-50"><Check size={14} /> {en ? 'Claim chat' : 'Nhận tư vấn'}</button>}
          {detail.status === 'HUMAN_ACTIVE' && <><button disabled={busy} onClick={() => setConfirmAction('return')} className="rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-50">{en ? 'Return to AI' : 'Trả về AI'}</button><button disabled={busy} onClick={() => setConfirmAction('close')} className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-700 disabled:opacity-50 dark:border-rose-800 dark:text-rose-300">{en ? 'Close' : 'Kết thúc'}</button></>}
        </div></header>
        <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/70 p-4 dark:bg-slate-950/30">{detail.messages.map(renderMessage)}<div ref={bottomRef} /></div>
        {detail.status === 'HUMAN_ACTIVE' ? <div className="space-y-3 border-t border-slate-200 p-3 dark:border-slate-800">
          <form onSubmit={send} className="flex gap-2"><input maxLength={1200} value={message} onChange={(event) => setMessage(event.target.value)} placeholder={en ? 'Message the customer…' : 'Nhập tin nhắn cho khách…'} className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"/><button disabled={busy || !message.trim() || detail.id !== selectedId} className="inline-flex items-center gap-1 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"><Send size={14}/> {en ? 'Send' : 'Gửi'}</button></form>
          <details className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"><summary className="cursor-pointer text-sm font-semibold"><span className="inline-flex items-center gap-2"><Package size={16}/> {en ? 'Insert product card' : 'Chèn card sản phẩm'}</span></summary><input value={productSearch} onChange={(event) => setProductSearch(event.target.value)} placeholder={en ? 'Search vehicle model…' : 'Tìm mẫu xe…'} className="my-3 w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"/><div className="max-h-44 space-y-2 overflow-y-auto">{products.map((product) => <div key={product.productModelId} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 p-2 dark:bg-slate-800"><div><div className="text-sm font-semibold">{product.name}</div><div className="text-xs text-slate-500">{formatVnd(product.price, language)} · {product.brand}</div></div><button disabled={busy} onClick={() => void mutate(detail.id, () => staffChatServices.sendProductCard(detail.id, product.productModelId))} className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">{en ? 'Send card' : 'Gửi card'}</button></div>)}</div></details>
        </div> : <div className="border-t border-slate-200 p-3 text-center text-xs text-slate-500 dark:border-slate-800">{detail.status === 'WAITING_FOR_SELLER' ? (en ? 'Claim this conversation to reply to the customer.' : 'Nhận hội thoại để bắt đầu trả lời khách.') : (en ? 'Conversation has ended or returned to AI.' : 'Hội thoại đã kết thúc hoặc đã được trả về AI.')}</div>}
      </section>}
    </div>

    <ConfirmDialog
      open={Boolean(confirmAction)}
      title={confirmAction === 'return' ? (en ? 'Return conversation to AI?' : 'Trả hội thoại về AI?') : (en ? 'Close this conversation?' : 'Kết thúc hội thoại này?')}
      description={
        confirmAction === 'return'
          ? (en ? 'The AI assistant will resume answering future customer messages in this chat.' : 'Trợ lý AI sẽ tiếp tục phản hồi các tin nhắn tiếp theo của khách.')
          : (en ? 'Closing ends live support for this conversation session.' : 'Kết thúc sẽ đóng phiên hỗ trợ trực tiếp hiện tại.')
      }
      confirmLabel={confirmAction === 'return' ? (en ? 'Return to AI' : 'Trả về AI') : (en ? 'Close' : 'Kết thúc')}
      cancelLabel={en ? 'Cancel' : 'Quay lại'}
      danger={confirmAction === 'close'}
      busy={busy}
      onConfirm={() => {
        if (!detail || !confirmAction) return;
        if (confirmAction === 'return') void mutate(detail.id, () => staffChatServices.returnToAi(detail.id));
        else void mutate(detail.id, () => staffChatServices.close(detail.id));
      }}
      onCancel={() => setConfirmAction(null)}
    />
  </div>;
}
