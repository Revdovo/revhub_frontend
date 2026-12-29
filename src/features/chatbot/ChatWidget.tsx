import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router';
import { MessageCircle, X, Send, ExternalLink, User, Bot, CheckCircle2, Headset } from 'lucide-react';
import { api, ApiError } from '../../services/apiClient';
import { streamApiEvents } from '../../services/apiClient';
import { useApp } from '../../context/AppContext';
import { chatbotIsAvailable } from './chatbotStatus';
import { parseChatbotXml, parseMessageContent, type ChatProductCard, type ParsedChatResponse } from './xmlParser';
import { formatVnd } from '../../utils/formatters';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant' | 'seller' | 'system';
  text: string;
  parsed?: ParsedChatResponse;
  card?: ChatProductCard | null;
  timestamp: number;
  optimistic?: boolean;
}

type BackendChatReply = {
  message: string;
  sessionId?: string;
  status?: 'AI_ACTIVE' | 'WAITING_FOR_SELLER' | 'HUMAN_ACTIVE' | 'CLOSED';
  parsed?: ParsedChatResponse;
  quickReplies?: string[];
  customerMessage?: ChatWireMessage;
  messages?: ChatWireMessage[];
  recommendations?: Array<{
    productModelId: string;
    slug: string;
    name: string;
    price?: number;
    fitTier: string;
    reasonCodes?: string[];
    reason?: string;
  }>;
  handoff?: {
    required: boolean;
  };
  signals?: {
    degraded?: boolean;
    contactDealer?: boolean;
    outOfScope?: boolean;
    spam?: boolean;
    locked?: boolean;
  };
};

type ChatWireMessage = { id: string; sender: 'CUSTOMER' | 'AI' | 'SELLER' | 'SYSTEM'; message: string; card?: ChatProductCard | null; createdAt: string };
type ChatHistoryItem = { id: string; status: 'AI_ACTIVE' | 'WAITING_FOR_SELLER' | 'HUMAN_ACTIVE' | 'CLOSED'; createdAt: string; updatedAt: string; lastMessage?: { message: string; sender: string; card?: ChatProductCard | null; created_at: string } };

function chatErrorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại rồi thử tải lịch sử chat.';
    if (error.status === 403) return 'Tài khoản hiện tại không có quyền truy cập lịch sử chat.';
    if (error.status >= 500) return fallback;
    return error.message || fallback;
  }
  return fallback;
}

const STARTER_PROMPTS = [
  'Tư vấn xe tay ga dưới 40 triệu',
  'Xe số tiết kiệm xăng cho sinh viên',
  'So sánh Honda Vision và Yamaha Janus',
  'Gặp chuyên viên tư vấn trực tiếp',
];

export function ChatWidget() {
  const { currentUser, authReady, setActiveModal } = useApp();
  const customerAccount = currentUser?.role === 'CUST';
  const [available, setAvailable] = useState(false);
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState('');
  const [chatStatus, setChatStatus] = useState<'AI_ACTIVE' | 'WAITING_FOR_SELLER' | 'HUMAN_ACTIVE' | 'CLOSED'>('AI_ACTIVE');
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [history, setHistory] = useState<ChatHistoryItem[]>([]);
  const [historyError, setHistoryError] = useState('');
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyRetry, setHistoryRetry] = useState(0);
  const [rideRequestFor, setRideRequestFor] = useState<{ id: string; name: string } | null>(null);
  const [rideRequestSent, setRideRequestSent] = useState(false);
  const [rideRequestBusy, setRideRequestBusy] = useState(false);
  const [rideRequestError, setRideRequestError] = useState('');
  const rideRequestKey = useRef('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef('');
  const sessionRef = useRef('');
  const loadGenRef = useRef(0);
  const sendingRef = useRef(false);
  const streamConnectedRef = useRef(false);
  const startFreshRef = useRef(false);

  useEffect(() => {
    let active = true;
    void api<{ enabled?: unknown }>('/chatbot/status')
      .then((status) => {
        if (active) setAvailable(chatbotIsAvailable(status));
      })
      .catch(() => {
        if (active) setAvailable(false);
      });
    return () => { active = false; };
  }, []);

  // Auto-scroll to bottom whenever messages change or loading state changes
  useEffect(() => {
    if (open) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, busy, open]);

  const mergeWireMessages = (items: ChatWireMessage[], response?: ParsedChatResponse, targetSessionId?: string) => {
    if (!items.length) return;
    if (targetSessionId && sessionRef.current !== targetSessionId) return;
    let attachedResponse = false;
    const mapped = items.map((item): ChatMessage => {
      const content = parseMessageContent(item.message, item.card);
      const isAiOrSeller = item.sender === 'AI' || item.sender === 'SELLER';
      return {
        id: item.id,
        sender: item.sender === 'CUSTOMER' ? 'user' : item.sender === 'SELLER' ? 'seller' : item.sender === 'SYSTEM' ? 'system' : 'assistant',
        text: isAiOrSeller ? content.text : item.message,
        card: content.card,
        parsed: response && !attachedResponse && item.sender === 'AI' && item.message
          ? (attachedResponse = true, response)
          : (content.recommendations || content.quickReplies) ? {
              message: content.text,
              recommendations: content.recommendations || [],
              quickReplies: content.quickReplies || [],
              handoff: content.handoff || { required: false },
            } : undefined,
        timestamp: Date.parse(item.createdAt) || Date.now(),
      };
    });
    setMessages((previous) => {
      if (targetSessionId && sessionRef.current !== targetSessionId) return previous;
      // Only deduplicate optimistic customer messages matching incoming wire items
      const wireUserTexts = new Set(mapped.filter((m) => m.sender === 'user').map((m) => m.text));
      const filtered = wireUserTexts.size > 0
        ? previous.filter((p) => !(p.optimistic && p.sender === 'user' && wireUserTexts.has(p.text) && !mapped.some((m) => m.id === p.id)))
        : previous;
      const byId = new Map(filtered.map((item) => [item.id, item]));
      for (const item of mapped) byId.set(item.id, { ...byId.get(item.id), ...item, optimistic: false });
      return [...byId.values()].sort((a, b) => a.timestamp - b.timestamp);
    });
    const last = items.at(-1)?.createdAt;
    if (last && (!cursorRef.current || Date.parse(last) > Date.parse(cursorRef.current))) cursorRef.current = last;
  };

  const historyStorageKey = customerAccount && currentUser ? `revhub-chat-session:${currentUser.id}` : '';
  const startNewChat = () => {
    loadGenRef.current += 1;
    startFreshRef.current = true;
    sessionRef.current = '';
    cursorRef.current = '';
    if (historyStorageKey) localStorage.removeItem(historyStorageKey);
    setSession('');
    setMessages([]);
    setChatStatus('AI_ACTIVE');
    setHistoryError('');
    setRideRequestFor(null);
  };

  const loadConversation = async (id: string, replace = true) => {
    if (!customerAccount || !currentUser) return;
    const gen = replace ? ++loadGenRef.current : loadGenRef.current;
    const query = new URLSearchParams({ sessionId: id });
    if (!replace && cursorRef.current) query.set('after', cursorRef.current);
    const result = await api<{ status: typeof chatStatus; messages: ChatWireMessage[] }>(`/chatbot/messages?${query}`);
    if (gen !== loadGenRef.current || (!replace && sessionRef.current !== id)) return;
    sessionRef.current = id;
    setSession(id);
    setChatStatus(result.status);
    localStorage.setItem(historyStorageKey, id);
    const latest = result.messages.at(-1);
    if (latest) setHistory((items) => {
      const updated = items.map((item) => item.id === id ? { ...item, status: result.status, updatedAt: latest.createdAt, lastMessage: { message: latest.message, sender: latest.sender, card: latest.card, created_at: latest.createdAt } } : item);
      return updated.sort((left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt));
    });
    if (replace) { setMessages([]); cursorRef.current = ''; }
    mergeWireMessages(result.messages, undefined, id);
  };

  useEffect(() => {
    let active = true;
    if (!customerAccount || !currentUser) {
      loadGenRef.current += 1; sessionRef.current = ''; cursorRef.current = '';
      setSession(''); setMessages([]); setHistory([]); setChatStatus('AI_ACTIVE'); setHistoryLoading(false); setHistoryError('');
      setRideRequestFor(null); setRideRequestSent(false); setRideRequestError(''); rideRequestKey.current = '';
      return () => { active = false; };
    }
    const restore = async () => {
      setHistoryLoading(true);
      setHistoryError('');
      const oldSession = sessionStorage.getItem('revhub-chat-session') || localStorage.getItem('revhub-chat-session') || '';
      const oldToken = sessionStorage.getItem('revhub-chat-token') || localStorage.getItem('revhub-chat-token') || '';
      if (oldSession && oldToken) {
        try {
          await api(`/chatbot/conversations/${encodeURIComponent(oldSession)}/bind-legacy`, { method: 'POST', body: JSON.stringify({ accessToken: oldToken }) });
          localStorage.setItem(`revhub-chat-session:${currentUser.id}`, oldSession);
        } catch {
          // Ignore bind failure, don't block user
        } finally {
          sessionStorage.removeItem('revhub-chat-session');
          sessionStorage.removeItem('revhub-chat-token');
          sessionStorage.removeItem('revhub-chat-status');
          localStorage.removeItem('revhub-chat-session');
          localStorage.removeItem('revhub-chat-token');
        }
      }
      const items = await api<ChatHistoryItem[]>('/chatbot/conversations');
      if (!active) return;
      setHistory(items);
      const saved = localStorage.getItem(`revhub-chat-session:${currentUser.id}`);
      const selected = items.find((item) => item.id === saved) ?? items[0];
      if (selected) {
        try {
          await loadConversation(selected.id);
        } catch {
          localStorage.removeItem(`revhub-chat-session:${currentUser.id}`);
          sessionRef.current = '';
          cursorRef.current = '';
          setSession('');
          setMessages([]);
          setChatStatus('AI_ACTIVE');
        }
      } else {
        sessionRef.current = '';
        cursorRef.current = '';
        setSession('');
        setMessages([]);
        setChatStatus('AI_ACTIVE');
      }
    };
    void restore().catch((error) => {
      if (active) {
        setHistoryError(chatErrorMessage(error, 'Không tải được lịch sử chat. Vui lòng kiểm tra kết nối rồi mở lại cuộc trò chuyện.'));
        setMessages([]);
      }
    }).finally(() => { if (active) setHistoryLoading(false); });
    return () => { active = false; };
  }, [currentUser?.id, currentUser?.role, historyRetry]);

  useEffect(() => {
    if (!open || !session || !customerAccount) return;
    let stopped = false;
    let controller: AbortController | undefined;
    const refresh = async () => {
      if (sendingRef.current || sessionRef.current !== session) return;
      try { await loadConversation(session, false); } catch { /* Reconnect performs another catch-up. */ }
    };
    const connect = async () => {
      while (!stopped) {
        controller = new AbortController();
        try {
          await streamApiEvents(`/chatbot/conversations/${encodeURIComponent(session)}/events`, controller.signal, () => void refresh(), () => { streamConnectedRef.current = true; void refresh(); });
          streamConnectedRef.current = false;
        } catch { streamConnectedRef.current = false; /* The next loop reconnects and catches up from the last message cursor. */ }
        if (!stopped) await new Promise((resolve) => window.setTimeout(resolve, 1200));
      }
    };
    const fallback = window.setInterval(() => { if (!streamConnectedRef.current) void refresh(); }, 15_000);
    void connect();
    return () => { stopped = true; streamConnectedRef.current = false; window.clearInterval(fallback); controller?.abort(); };
  }, [open, session, currentUser?.id, customerAccount]);

  if (!available || !authReady || (currentUser && currentUser.role !== 'CUST')) return null;

  const send = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (busy || historyLoading || historyError || !trimmed) return;
    if (!customerAccount) { setInput(trimmed); setActiveModal('login'); return; }

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      sender: 'user',
      text: trimmed,
      timestamp: Date.now(),
      optimistic: true,
    };

    sendingRef.current = true;
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setBusy(true);

    try {
      let currentSession = session;
      if (!currentSession) {
        const existing = startFreshRef.current ? undefined : history.find((item) => item.status !== 'CLOSED');
        startFreshRef.current = false;
        if (existing) {
          currentSession = existing.id;
          sessionRef.current = currentSession;
          cursorRef.current = '';
          setSession(currentSession);
        } else {
          const created = await api<{ sessionId: string; status: typeof chatStatus }>('/chatbot/sessions', { method: 'POST' });
          currentSession = created.sessionId;
          loadGenRef.current += 1;
          sessionRef.current = currentSession;
          cursorRef.current = '';
          setSession(currentSession);
          localStorage.setItem(historyStorageKey, currentSession);
          setHistory((prev) => [{ id: currentSession, status: created.status, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }, ...prev.filter((item) => item.id !== currentSession)]);
        }
      }

      const result = await api<BackendChatReply>('/chatbot/messages', {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ sessionId: currentSession, message: trimmed }),
      });

      const parsed = result.parsed || parseChatbotXml(result.message);
      setMessages((prev) => prev.filter((item) => item.id !== userMsg.id));
      if (result.customerMessage) mergeWireMessages([result.customerMessage], undefined, currentSession);
      if (result.messages) mergeWireMessages(result.messages, parsed, currentSession);
      setChatStatus(result.status ?? 'AI_ACTIVE');
      if (!result.messages?.length && parsed.message) setMessages((prev) => [...prev, { id: crypto.randomUUID(), sender: 'assistant', text: parsed.message, parsed, timestamp: Date.now() }]);
    } catch (error) {
      setMessages((prev) => prev.filter((item) => item.id !== userMsg.id));
      const errorParsed: ParsedChatResponse = {
        message: chatErrorMessage(error, 'Hệ thống đang tạm thời gián đoạn. Tin nhắn của bạn chưa được gửi, vui lòng thử lại sau ít phút.'),
        recommendations: [],
        quickReplies: [],
        handoff: { required: false },
      };

      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          sender: 'assistant',
          text: errorParsed.message,
          parsed: errorParsed,
          timestamp: Date.now(),
        },
      ]);
    } finally {
      sendingRef.current = false;
      setBusy(false);
    }
  };

  const lastAssistantMsg = [...messages].reverse().find((m) => m.sender === 'assistant');
  const activeQuickReplies = chatStatus === 'AI_ACTIVE' && lastAssistantMsg?.parsed?.quickReplies?.length
    ? lastAssistantMsg.parsed.quickReplies
    : messages.length === 0
      ? STARTER_PROMPTS
      : [];

  const stripXmlTags = (raw: string) => raw
    .replace(/<think>[\s\S]*?(?:<\/think>|$)/gi, '')
    .replace(/<thinking>[\s\S]*?(?:<\/thinking>|$)/gi, '')
    .replace(/<thought>[\s\S]*?(?:<\/thought>|$)/gi, '')
    .replace(/<(?:state|status|recommendations|quickReplies|handoff)>[\s\S]*?(?:<\/(?:state|status|recommendations|quickReplies|handoff)>|$)/gi, '')
    .replace(/<\/?[a-zA-Z_][a-zA-Z0-9_:-]*(?:\s[^<>]*)?\/?>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const renderFitBadge = (tier: string) => {
    switch (tier) {
      case 'EXCELLENT':
      case 'FLAT_FOOT':
        return <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"><CheckCircle2 size={12}/> Rất phù hợp</span>;
      case 'GOOD':
        return <span className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-800 dark:bg-brand-950/60 dark:text-brand-200"><CheckCircle2 size={12}/> Phù hợp</span>;
      case 'MODERATE':
      case 'ONE_FOOT':
      case 'TIPTOE':
        return <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">Nên ngồi thử</span>;
      case 'CHALLENGING':
        return <span className="inline-flex items-center gap-1 rounded-lg bg-rose-100 px-2 py-0.5 text-[11px] font-medium text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">Yên khá cao</span>;
      default:
        return <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">Cần chiều cao</span>;
    }
  };

  return (
      <div className="fixed bottom-20 right-4 z-40 md:bottom-6">
      {open && (
        <section
          aria-label="Tư vấn chọn mua xe"
          className="mb-3 flex h-[min(78dvh,620px)] w-[min(94vw,410px)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl transition-all dark:border-slate-800 dark:bg-slate-900"
        >
          {/* Header */}
          <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-xl bg-brand-800 text-white shadow-xs">
                {chatStatus === 'HUMAN_ACTIVE' ? (
                  <Headset size={17} aria-hidden="true" />
                ) : (
                  <MessageCircle size={17} aria-hidden="true" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <strong className="text-sm font-bold tracking-tight">{chatStatus === 'HUMAN_ACTIVE' ? 'Tư vấn viên RevHub' : chatStatus === 'WAITING_FOR_SELLER' ? 'Đang kết nối tư vấn viên' : 'RevHub Tư Vấn'}</strong>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{chatStatus === 'WAITING_FOR_SELLER' ? 'Nhân viên sẽ trả lời tại cuộc trò chuyện này' : chatStatus === 'HUMAN_ACTIVE' ? 'Bạn đang trò chuyện trực tiếp với nhân viên' : 'Tư vấn chọn xe theo nhu cầu của bạn'}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {customerAccount && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={startNewChat}
                  title="Bắt đầu cuộc trò chuyện mới"
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  + Mới
                </button>
              )}
              <button
                type="button"
                aria-label="Đóng"
                onClick={() => setOpen(false)}
                className="grid size-8 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <X size={18} />
              </button>
            </div>
          </header>

          {customerAccount && history.length > 0 && <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50/70 px-3 py-2 dark:border-slate-800 dark:bg-slate-900/60"><label htmlFor="chat-history" className="shrink-0 text-xs text-slate-500 dark:text-slate-400">Lịch sử chat</label><select id="chat-history" value={session} onChange={(event) => { const nextId = event.target.value; if (!nextId) { startNewChat(); return; } startFreshRef.current = false; void loadConversation(nextId).catch(() => setHistoryError('Không tải được cuộc trò chuyện.')); }} disabled={busy || historyLoading} className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"><option value="">Cuộc trò chuyện mới</option>{history.map((item) => <option key={item.id} value={item.id}>{new Date(item.updatedAt).toLocaleString('vi-VN')} · {item.status}</option>)}</select></div>}

          {!customerAccount && (
            <div className="border-b border-slate-200 bg-brand-50/70 px-4 py-3 text-sm dark:border-slate-800 dark:bg-brand-950/30">
              <p className="font-semibold text-slate-900 dark:text-slate-100">Đăng nhập để bắt đầu trò chuyện</p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">Lịch sử chat sẽ được lưu trong tài khoản để bạn có thể quay lại sau.</p>
              <button type="button" onClick={() => setActiveModal('login')} className="mt-2 rounded-xl bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-800">Đăng nhập / Tạo tài khoản</button>
            </div>
          )}

          {/* Messages Container */}
          {historyError && (
            <div role="alert" className="mx-3 mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
              <p>{historyError}</p>
              <button type="button" onClick={() => setHistoryRetry((value) => value + 1)} className="mt-1 font-semibold underline">Thử tải lại lịch sử</button>
            </div>
          )}
          <div className="flex-1 space-y-3.5 overflow-y-auto p-3.5 text-sm" aria-live="polite">
            {messages.length === 0 && customerAccount && (
              <div className="space-y-3 py-3 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                  <Bot size={26} />
                </div>
                <div>
                  <h4 className="font-semibold text-slate-900 dark:text-slate-100">Chào mừng bạn đến với RevHub!</h4>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Mình có thể tư vấn mẫu xe theo ngân sách, mục đích sử dụng (đi làm, đi học, đi xa) và chiều cao chống chân.
                  </p>
                </div>
                <div className="pt-2 text-left">
                  <span className="text-[11px] font-semibold text-slate-400">Gợi ý bắt đầu nhanh:</span>
                  <div className="mt-1.5 space-y-1.5">
                    {STARTER_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        disabled={busy || historyLoading}
                        onClick={() => void send(prompt)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 text-left text-xs font-medium text-slate-700 transition hover:border-brand-300 hover:bg-brand-50/60 hover:text-brand-800 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:border-brand-700 dark:hover:bg-slate-800 dark:hover:text-brand-200"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {messages.map((item) => {
              const isUser = item.sender === 'user';
              const parsed = item.parsed;

              return (
                <div
                  key={item.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-end gap-2 max-w-[88%]">
                    {!isUser && item.sender !== 'system' && (
                      <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {item.sender === 'seller' ? <Headset size={15} /> : <Bot size={15} />}
                      </div>
                    )}
                    <div
                      className={`rounded-2xl px-3.5 py-2.5 ${
                        isUser
                          ? 'bg-brand-700 text-white rounded-br-md shadow-xs'
                          : item.sender === 'system' ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200 rounded-xl text-center text-xs' : item.sender === 'seller' ? 'bg-emerald-50/90 text-slate-800 dark:bg-emerald-950/40 dark:text-slate-100 rounded-bl-md border border-emerald-200/70 dark:border-emerald-800/60' : 'bg-slate-50 text-slate-800 dark:bg-slate-800/80 dark:text-slate-100 rounded-bl-md border border-slate-200/80 dark:border-slate-800'
                      }`}
                    >
                      {item.sender === 'seller' && <div className="mb-1 text-[10px] font-semibold text-emerald-800 dark:text-emerald-300">Nhân viên RevHub</div>}
                      {item.text && <p className="whitespace-pre-line leading-relaxed text-[13px]">{isUser ? item.text : stripXmlTags(parsed?.message || parseMessageContent(item.text).text)}</p>}

                      {item.card && !(item.sender === 'assistant' && messages.some((entry) =>
                        entry.parsed?.recommendations.some((recommendation) =>
                          recommendation.productModelId === item.card?.productModelId
                        )
                      )) && (
                        <div className="mt-1.5 rounded-xl border border-slate-200 bg-white p-2.5 text-slate-800 shadow-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
                          <div className="font-semibold">{item.card.name}</div>
                          {item.card.price ? (
                            <div className="mt-0.5 text-xs font-semibold tabular-nums text-brand-700 dark:text-brand-300">
                              {formatVnd(item.card.price)}
                            </div>
                          ) : null}
                          <Link
                            to={'/products/' + encodeURIComponent(item.card.productModelId)}
                            className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-brand-700 hover:underline dark:text-brand-300"
                          >
                            Xem chi tiết xe <ExternalLink size={11} />
                          </Link>
                        </div>
                      )}

                      {/* Recommendations cards */}
                      {!isUser && (() => {
                        const validRecommendations = (parsed?.recommendations ?? []).filter((m) => {
                          const tier = String(m?.fitTier ?? '').toUpperCase();
                          if (!tier || tier === 'UNKNOWN') return false;
                          const fit = m?.fitAssessment;
                          if (fit) {
                            if (
                              fit.stopReach?.status === 'INSUFFICIENT_DATA' ||
                              fit.seatedPosture?.status === 'INSUFFICIENT_DATA' ||
                              fit.handling?.status === 'INSUFFICIENT_DATA'
                            ) {
                              return false;
                            }
                          }
                          return true;
                        });
                        if (validRecommendations.length === 0) return null;
                        return (
                          <div className="mt-3 space-y-2 border-t border-slate-200 pt-2.5 dark:border-slate-800">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-400">
                              Gợi ý phù hợp cho bạn:
                            </span>
                            {validRecommendations.slice(0, 3).map((m) => (
                            <div
                              key={m.productModelId || m.name}
                              className="group rounded-xl border border-slate-200 bg-white p-2.5 shadow-xs transition hover:border-brand-400 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-brand-600"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <h5 className="font-semibold text-slate-900 group-hover:text-brand-700 dark:text-white dark:group-hover:text-brand-300">
                                    {m.name}
                                  </h5>
                                  {m.price ? (
                                    <p className="text-xs font-semibold tabular-nums text-brand-700 dark:text-brand-300">
                                      {formatVnd(m.price)}
                                    </p>
                                  ) : null}
                                </div>
                                {renderFitBadge(m.fitTier)}
                              </div>

                              {m.reason && (
                                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                                  {m.reason}
                                </p>
                              )}
                              {m.fitAssessment && (
                                <div className="mt-2 rounded-lg border border-slate-200/70 bg-slate-50 p-2 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300">
                                  <div className="font-semibold">Đánh giá minh bạch · {m.fitAssessment.useCase === 'CITY' ? 'Đi phố' : m.fitAssessment.useCase === 'LONG_RIDE' ? 'Đường dài' : 'Hỗn hợp'}</div>
                                  <p>Chống chân: {m.fitAssessment.stopReach.explanation}</p>
                                  <p>Tư thế ngồi: {m.fitAssessment.seatedPosture.explanation}</p>
                                  <p>Dắt xe: {m.fitAssessment.handling.explanation}</p>
                                  {m.fitAssessment.stopReach.sources.map((source) => {
                                    let safeUrl: string | null = null;
                                    try {
                                      const parsedUrl = new URL(source);
                                      if (parsedUrl.protocol === 'http:' || parsedUrl.protocol === 'https:') {
                                        safeUrl = parsedUrl.toString();
                                      }
                                    } catch {
                                      safeUrl = null;
                                    }
                                    if (!safeUrl) return null;
                                    return (
                                      <a key={safeUrl} href={safeUrl} target="_blank" rel="noopener noreferrer" className="block text-brand-700 underline dark:text-brand-300">
                                        Nguồn thông số
                                      </a>
                                    );
                                  })}
                                </div>
                              )}

                              <div className="mt-2 flex items-center justify-end">
                                <button type="button" onClick={() => { setRideRequestFor({ id: m.productModelId, name: m.name }); setRideRequestSent(false); setRideRequestError(''); rideRequestKey.current = ''; }} className="mr-3 text-[11px] font-medium text-emerald-700 hover:underline dark:text-emerald-400">Yêu cầu ngồi thử</button>
                                <Link
                                  to={`/products/${encodeURIComponent(m.productModelId)}`}
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-700 hover:underline dark:text-brand-300"
                                >
                                  Xem chi tiết xe <ExternalLink size={11} />
                                </Link>
                              </div>
                            </div>
                          ))}
                          </div>
                        );
                      })()}

                      {/* Human Handoff Card */}
                      {!isUser && parsed?.handoff?.required && chatStatus === 'WAITING_FOR_SELLER' && <div className="mt-2 rounded-lg bg-amber-100 px-2.5 py-2 text-[11px] text-amber-900 dark:bg-amber-950/70 dark:text-amber-200">Đang kết nối bạn với nhân viên. Bạn có thể tiếp tục nhắn tại đây.</div>}
                    </div>
                    {isUser && (
                      <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-950/70 dark:text-brand-300">
                        <User size={15} />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {rideRequestFor && (
              <form
                className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs dark:border-emerald-900 dark:bg-emerald-950/30"
                onChange={() => { rideRequestKey.current = ''; }}
                onSubmit={async (event) => {
                event.preventDefault(); if (rideRequestBusy || rideRequestSent) return;
                const form = new FormData(event.currentTarget);
                const cleanName = String(form.get('name') ?? '').trim();
                const cleanPhone = String(form.get('phone') ?? '').replace(/[\s.-]/g, '').trim();
                const cleanShowroom = String(form.get('showroom') ?? '').trim();
                const cleanTime = String(form.get('time') ?? '').trim();
                if (cleanName.length < 2 || !/^(0|\+?84)[0-9]{8,10}$/.test(cleanPhone) || cleanTime.length < 3) {
                  setRideRequestError('Vui lòng nhập họ tên, số điện thoại hợp lệ và khung thời gian (tối thiểu 3 ký tự).');
                  return;
                }
                setRideRequestError('');
                setRideRequestBusy(true);
                try {
                  if (!rideRequestKey.current) rideRequestKey.current = crypto.randomUUID();
                  await api('/chatbot/test-ride-requests', {
                    method: 'POST',
                    headers: { 'Idempotency-Key': rideRequestKey.current },
                    body: JSON.stringify({
                      name: cleanName,
                      phone: cleanPhone,
                      productModelId: rideRequestFor.id || undefined,
                      preferredShowroom: cleanShowroom || undefined,
                      preferredTimeWindow: cleanTime,
                      consent: form.get('consent') === 'on',
                    }),
                  });
                  setRideRequestSent(true);
                } catch (cause) {
                  rideRequestKey.current = '';
                  setRideRequestError(cause instanceof Error ? cause.message : 'Chưa gửi được yêu cầu. Vui lòng thử lại.');
                } finally { setRideRequestBusy(false); }
              }}>
                <div className="mb-2 font-semibold text-slate-900 dark:text-slate-100">Yêu cầu nhân viên xác nhận lịch ngồi thử · {rideRequestFor.name}</div>
                {rideRequestError && <p role="alert" className="mb-2 rounded-lg bg-rose-50 p-2 text-rose-700 dark:bg-rose-950/50 dark:text-rose-200">{rideRequestError}</p>}
                {rideRequestSent ? (
                  <div className="space-y-2">
                    <p>Đã ghi nhận yêu cầu. Nhân viên showroom sẽ liên hệ xác nhận; đây chưa phải lịch hẹn đã đặt.</p>
                    <button type="button" onClick={() => { setRideRequestFor(null); rideRequestKey.current = ''; }} className="rounded-lg bg-white px-3 py-1.5 font-semibold text-slate-700 shadow-xs dark:bg-slate-800 dark:text-slate-200">Đóng</button>
                  </div>
                ) : <>
                  <input required minLength={2} maxLength={120} name="name" placeholder="Họ tên" className="mb-2 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-slate-900 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" />
                  <input required minLength={9} maxLength={15} name="phone" placeholder="Số điện thoại (VD: 0901234567)" className="mb-2 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-slate-900 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" />
                  <input name="showroom" maxLength={160} placeholder="Showroom mong muốn (không bắt buộc)" className="mb-2 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-slate-900 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" />
                  <input required minLength={3} maxLength={160} name="time" placeholder="Khung thời gian mong muốn (tối thiểu 3 ký tự)" className="mb-2 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-slate-900 outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" />
                  <label className="flex gap-2"><input required type="checkbox" name="consent" /> Tôi đồng ý để nhân viên liên hệ nhằm xác nhận yêu cầu.</label>
                  <button type="submit" disabled={rideRequestBusy} className="mt-2 rounded-lg bg-emerald-700 px-3 py-2 font-semibold text-white disabled:opacity-50">{rideRequestBusy ? 'Đang gửi…' : 'Gửi yêu cầu'}</button>
                  <button type="button" onClick={() => { setRideRequestFor(null); rideRequestKey.current = ''; }} className="ml-2 rounded-lg px-3 py-2 text-slate-600 hover:bg-emerald-100/70 dark:text-slate-300 dark:hover:bg-emerald-900/40">Đóng</button>
                </>}
              </form>
            )}

            {busy && (
              <div className="flex items-end gap-2">
                <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  <Bot size={15} />
                </div>
                <div className="rounded-2xl rounded-bl-md border border-slate-200/80 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/80">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 animate-bounce rounded-full bg-brand-500 [animation-delay:-0.3s]"></span>
                    <span className="h-2 w-2 animate-bounce rounded-full bg-brand-500 [animation-delay:-0.15s]"></span>
                    <span className="h-2 w-2 animate-bounce rounded-full bg-brand-500"></span>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Replies & Input */}
          <div className="border-t border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/90">
            {chatStatus === 'CLOSED' && customerAccount && <button type="button" disabled={busy || historyLoading} onClick={async () => { setBusy(true); try { const created = await api<{ sessionId: string; status: typeof chatStatus }>('/chatbot/sessions', { method: 'POST' }); loadGenRef.current += 1; sessionRef.current = created.sessionId; cursorRef.current = ''; setSession(created.sessionId); setChatStatus(created.status); setMessages([]); localStorage.setItem(historyStorageKey, created.sessionId); setHistory((previous) => [{ id: created.sessionId, status: created.status, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }, ...previous]); } catch { setHistoryError('Không thể bắt đầu cuộc trò chuyện mới. Hãy thử lại.'); } finally { setBusy(false); } }} className="mb-2 w-full rounded-xl bg-brand-700 p-2.5 text-sm font-semibold text-white transition hover:bg-brand-800 disabled:opacity-50">Bắt đầu cuộc trò chuyện mới</button>}
            {activeQuickReplies.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {activeQuickReplies.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={!authReady || historyLoading || Boolean(historyError) || busy || chatStatus === 'CLOSED'}
                    onClick={() => void send(q)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-brand-400 hover:bg-brand-50 hover:text-brand-800 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-brand-600 dark:hover:bg-slate-700"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send(input);
              }}
              className="flex items-center gap-2"
            >
              <input
                aria-label="Nhập câu hỏi tư vấn"
                maxLength={1200}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={!authReady || !customerAccount || historyLoading || Boolean(historyError) || busy || chatStatus === 'CLOSED'}
                className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-xs transition focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:disabled:bg-slate-900"
                placeholder="Hỏi về ngân sách, loại xe, chiều cao..."
              />
              <button
                type="submit"
                disabled={!authReady || !customerAccount || historyLoading || Boolean(historyError) || busy || !input.trim() || chatStatus === 'CLOSED'}
                aria-label="Gửi tin nhắn"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-700 text-white shadow-xs transition hover:bg-brand-800 disabled:opacity-50"
              >
                <Send size={15} />
              </button>
            </form>
          </div>
        </section>
      )}

      {/* Floating Toggle Button */}
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="Mở trợ lý tư vấn chọn xe"
        className="group relative ml-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-800 text-white shadow-lg transition hover:bg-brand-700 active:scale-95"
      >
        <MessageCircle size={24} />
      </button>
    </div>
  );
}
