import { useEffect, useState } from 'react';
import { api, ApiError } from '../../../../services/apiClient';
import { Brain, MessageSquare, ShieldAlert, Sparkles, Wrench } from 'lucide-react';

type Provider = 'google' | 'openrouter' | 'mock';
type Settings = {
  enabled: boolean;
  provider: Provider;
  model_id: string;
  temperature: number;
  max_output_tokens: number;
  fallback_provider: Provider | null;
  fallback_model_id: string | null;
  version: number;
  thinking_provider?: Provider;
  thinking_model_id?: string | null;
};
type RuntimeReaderIssue = 'missing' | 'malformed' | 'wrong-role' | 'expired' | 'reader-unavailable' | 'not-initialized' | null;
type SettingsResponse = { settings: Settings; runtimeReaderConfigured: boolean; runtimeReaderIssue: RuntimeReaderIssue };
type ProviderIssue = 'AUTH' | 'ENDPOINT' | 'QUOTA' | 'UPSTREAM' | 'DNS' | 'TLS' | 'CONNECTION' | 'NETWORK' | 'REQUEST' | 'RESPONSE';
type Models = { configured: boolean; models: Array<{ id: string; name: string }>; providerErrorCode?: ProviderIssue; providerErrorDetail?: string };

const PROVIDERS: Array<{ id: Provider; label: string }> = [
  { id: 'google', label: 'Google AI Studio / Gemini API' },
  { id: 'openrouter', label: 'OpenRouter / Proxy tương thích OpenAI' },
  { id: 'mock', label: 'Mock offline (Nội bộ & Test)' },
];

const ISSUE_MESSAGES: Record<ProviderIssue, string> = {
  AUTH: 'Provider từ chối API key hoặc quyền liệt kê model. Kiểm tra key và quyền của key.',
  ENDPOINT: 'Provider trả 404. Đặt base URL dạng https://host/v1; backend tự thêm /models và /chat/completions.',
  QUOTA: 'Provider đã giới hạn yêu cầu (429). Kiểm tra quota hoặc đợi rồi tải lại.',
  UPSTREAM: 'Proxy/provider đang lỗi hoặc timeout. Kiểm tra dịch vụ proxy rồi thử lại.',
  DNS: 'Backend không phân giải được hostname trong base URL của provider. Kiểm tra OPENROUTER_BASE_URL hoặc GOOGLE_AI_BASE_URL và DNS của máy backend.',
  TLS: 'Kết nối TLS tới base URL của provider thất bại. Kiểm tra chứng chỉ, hostname, giờ hệ thống và CA trên máy backend.',
  CONNECTION: 'Backend không mở được kết nối TCP tới base URL của provider. Kiểm tra firewall và kết nối HTTPS từ máy backend.',
  NETWORK: 'Yêu cầu mạng từ backend tới base URL của provider thất bại. Khởi động lại backend để nạp cấu hình mới rồi thử lại.',
  REQUEST: 'Backend không tạo được request provider hợp lệ. Kiểm tra base URL HTTPS và định dạng cấu hình provider.',
  RESPONSE: 'Proxy trả JSON không đúng dạng OpenAI-compatible. Endpoint /models cần trả danh sách trong data hoặc models.',
};

const RUNTIME_READER_MESSAGES: Record<Exclude<RuntimeReaderIssue, null>, string> = {
  missing: 'Backend thiếu CHAT_DB_ROLE_JWT. Cần cấu hình JWT chatbot reader để đọc cài đặt runtime.',
  malformed: 'CHAT_DB_ROLE_JWT không đúng định dạng JWT. Cần JWT gồm 3 phần, có role revhub_chatbot_reader và thời hạn exp.',
  'wrong-role': 'CHAT_DB_ROLE_JWT phải là JWT có role revhub_chatbot_reader.',
  expired: 'CHAT_DB_ROLE_JWT đã hết hạn hoặc thiếu claim exp. Hãy cấp và cấu hình JWT chatbot reader còn hạn.',
  'reader-unavailable': 'Backend không đọc được cài đặt chatbot từ Supabase. Kiểm tra chữ ký JWT, quyền đọc runtime và migration chatbot.',
  'not-initialized': 'Chatbot chưa được khởi tạo. Hãy kiểm tra cài đặt runtime trong Supabase.',
};

const errorMessage = (error: unknown, fallback: string) => error instanceof ApiError ? error.message : fallback;

export function ChatbotSettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);

  // Model Thinking
  const [thinkingProvider, setThinkingProvider] = useState<Provider>('mock');
  const [thinkingModels, setThinkingModels] = useState<Models['models']>([]);
  const [thinkingModelsError, setThinkingModelsError] = useState('');
  const [thinkingModel, setThinkingModel] = useState('mock');

  // Model Chính (Tạo nội dung chat)
  const [provider, setProvider] = useState<Provider>('mock');
  const [models, setModels] = useState<Models['models']>([]);
  const [modelsError, setModelsError] = useState('');
  const [model, setModel] = useState('mock');
  const [temperature, setTemperature] = useState(0.3);
  const [maxOutputTokens, setMaxOutputTokens] = useState(1024);

  // Model Fallback
  const [fallbackProvider, setFallbackProvider] = useState<Provider | ''>('');
  const [fallbackModels, setFallbackModels] = useState<Models['models']>([]);
  const [fallbackModelsError, setFallbackModelsError] = useState('');
  const [fallbackModel, setFallbackModel] = useState('');

  const [status, setStatus] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const [runtimeReaderConfigured, setRuntimeReaderConfigured] = useState<boolean | null>(null);
  const [runtimeReaderIssue, setRuntimeReaderIssue] = useState<RuntimeReaderIssue>(null);

  const load = async () => {
    const result = await api<SettingsResponse>('/admin/chatbot/settings');
    setSettings(result.settings);
    setRuntimeReaderConfigured(result.runtimeReaderConfigured);
    setRuntimeReaderIssue(result.runtimeReaderIssue);

    setProvider(result.settings.provider);
    setModel(result.settings.model_id);
    setTemperature(result.settings.temperature);
    setMaxOutputTokens(result.settings.max_output_tokens);

    setThinkingProvider(result.settings.thinking_provider ?? 'mock');
    setThinkingModel(result.settings.thinking_model_id ?? 'mock');

    setFallbackProvider(result.settings.fallback_provider ?? '');
    setFallbackModel(result.settings.fallback_model_id ?? '');
  };

  useEffect(() => {
    void load().catch((error) => setSaveError(errorMessage(error, 'Không thể tải cài đặt chatbot. Hãy xác nhận migration đã được chạy.')));
  }, []);

  // Fetch models for Thinking Provider
  useEffect(() => {
    let active = true;
    setThinkingModelsError('');
    void api<Models>(`/admin/chatbot/settings/models?provider=${thinkingProvider}`).then((r) => {
      if (!active) return;
      setThinkingModels(r.models);
      setThinkingModelsError(r.providerErrorCode ? `${ISSUE_MESSAGES[r.providerErrorCode]}${r.providerErrorDetail ? ` (${r.providerErrorDetail})` : ''}` : !r.configured ? 'Provider chưa được cấu hình trên backend.' : '');
      setThinkingModel((current) => current || r.models[0]?.id || (thinkingProvider === 'mock' ? 'mock' : ''));
    }).catch((error) => {
      if (active) {
        setThinkingModels([]);
        setThinkingModelsError(errorMessage(error, 'Không tải được danh sách model thinking.'));
      }
    });
    return () => { active = false; };
  }, [thinkingProvider]);

  // Fetch models for Primary Provider
  useEffect(() => {
    let active = true;
    setModelsError('');
    void api<Models>(`/admin/chatbot/settings/models?provider=${provider}`).then((r) => {
      if (!active) return;
      setModels(r.models);
      setModelsError(r.providerErrorCode ? `${ISSUE_MESSAGES[r.providerErrorCode]}${r.providerErrorDetail ? ` (${r.providerErrorDetail})` : ''}` : !r.configured ? 'Provider chưa được cấu hình trên backend. Kiểm tra env và khởi động lại backend.' : '');
      setModel((current) => current || r.models[0]?.id || (provider === 'mock' ? 'mock' : ''));
    }).catch((error) => {
      if (active) {
        setModels([]);
        setModelsError(errorMessage(error, 'Không tải được danh sách model.'));
      }
    });
    return () => { active = false; };
  }, [provider]);

  // Fetch models for Fallback Provider
  useEffect(() => {
    let active = true;
    if (!fallbackProvider) {
      setFallbackModels([]);
      setFallbackModelsError('');
      return () => { active = false; };
    }
    setFallbackModelsError('');
    void api<Models>(`/admin/chatbot/settings/models?provider=${fallbackProvider}`).then((r) => {
      if (!active) return;
      setFallbackModels(r.models);
      setFallbackModelsError(r.providerErrorCode ? `${ISSUE_MESSAGES[r.providerErrorCode]}${r.providerErrorDetail ? ` (${r.providerErrorDetail})` : ''}` : !r.configured ? 'Provider chưa được cấu hình trên backend. Kiểm tra env và khởi động lại backend.' : '');
      setFallbackModel((current) => current || r.models[0]?.id || (fallbackProvider === 'mock' ? 'mock' : ''));
    }).catch((error) => {
      if (active) {
        setFallbackModels([]);
        setFallbackModelsError(errorMessage(error, 'Không tải được danh sách model fallback.'));
      }
    });
    return () => { active = false; };
  }, [fallbackProvider]);

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    setSaveError('');
    setStatus('');
    try {
      const result = await api<{ settings: Settings }>('/admin/chatbot/settings', {
        method: 'PUT',
        body: JSON.stringify({
          version: settings.version,
          enabled: settings.enabled,
          provider,
          modelId: model.trim(),
          temperature,
          maxOutputTokens,
          fallbackProvider: fallbackProvider || null,
          fallbackModelId: fallbackProvider ? fallbackModel.trim() : null,
          thinkingProvider,
          thinkingModelId: thinkingModel.trim() || null,
        }),
      });
      setSettings(result.settings);
      setTemperature(result.settings.temperature);
      setMaxOutputTokens(result.settings.max_output_tokens);
      setStatus('Đã lưu thành công cài đặt hệ thống 2-Stage Model (Thinking + Generation).');
    } catch (error) {
      setSaveError(errorMessage(error, 'Lưu thất bại. Tải lại trang nếu có xung đột phiên bản.'));
    } finally {
      setSaving(false);
    }
  };

  const providerSelect = (value: Provider, onChange: (value: Provider) => void, label: string) => (
    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as Provider)}
        className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white p-2.5 text-sm shadow-sm dark:border-slate-700 dark:bg-slate-800"
      >
        {PROVIDERS.map((item) => (
          <option key={item.id} value={item.id}>{item.label}</option>
        ))}
      </select>
    </label>
  );

  const modelSelect = (value: string, onChange: (value: string) => void, options: Models['models'], label: string, listId: string, placeholder = 'Nhập model ID chính xác') => (
    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
      {label}
      <input
        list={listId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white p-2.5 text-sm shadow-sm dark:border-slate-700 dark:bg-slate-800"
      />
      <datalist id={listId}>
        {options.map((item) => (
          <option key={item.id} value={item.id}>{item.name}</option>
        ))}
      </datalist>
    </label>
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <header className="border-b border-slate-200 pb-4 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-700 text-white shadow-md">
            <Brain size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Cấu hình Hệ thống AI Tư vấn (2-Stage Architecture)</h1>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Mô hình 2 bước: Model Thinking phân tích intent & gọi Tool tra cứu kho xe, sau đó Model Chính tạo nội dung phản hồi chính xác.
            </p>
          </div>
        </div>
      </header>

      {settings && (
        <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
            <div>
              <strong className="block text-sm font-semibold text-slate-900 dark:text-white">Trạng thái hoạt động</strong>
              <span className="text-xs text-slate-500 dark:text-slate-400">Bật/tắt trợ lý tư vấn trên toàn bộ website</span>
            </div>
            <label className="relative inline-flex cursor-pointer items-center">
              <input
                type="checkbox"
                checked={settings.enabled}
                disabled={!runtimeReaderConfigured && !settings.enabled}
                onChange={(e) => setSettings({ ...settings, enabled: e.target.checked })}
                className="peer sr-only"
              />
              <div className="relative h-6 w-11 rounded-full bg-slate-300 transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow-xs after:transition-transform after:content-[''] peer-checked:bg-brand-700 peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500 dark:bg-slate-700" />
              <span className="ml-3 text-sm font-medium">{settings.enabled ? 'Đang bật' : 'Đang tắt'}</span>
            </label>
          </div>

          {runtimeReaderConfigured === false && (
            <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
              {RUNTIME_READER_MESSAGES[runtimeReaderIssue ?? 'reader-unavailable']}
            </p>
          )}

          {/* STAGE 1: THINKING MODEL */}
          <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-5 dark:border-indigo-900/50 dark:bg-indigo-950/20">
            <div className="mb-3 flex items-start gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <Brain size={18} />
              </div>
              <div>
                <h3 className="font-semibold text-indigo-950 dark:text-indigo-200">
                  Bước 1: Model Thinking (Phân tích Intent, Chống bypass & Lựa chọn Tool)
                </h3>
                <p className="mt-0.5 text-xs text-indigo-800/80 dark:text-indigo-300/80">
                  Model này tiếp nhận prompt khách hàng, kiểm tra an toàn (chống bypass/jailbreak), xem danh mục Tools (search_vehicles, get_vehicle_detail, compare_vehicles) và đưa ra quyết định gọi Tool kèm lý do.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 pt-2">
              {providerSelect(thinkingProvider, (next) => { setThinkingProvider(next); setThinkingModel(''); }, 'Nhà cung cấp cho Thinking')}
              {modelSelect(thinkingModel, setThinkingModel, thinkingModels, 'Model ID Thinking', 'thinking-models', 'Ví dụ: gemini-2.0-flash-thinking-exp hoặc mock')}
            </div>
            {thinkingModelsError && <p className="mt-2 text-xs text-amber-600">{thinkingModelsError}</p>}
          </div>

          {/* STAGE 2: GENERATION / PRIMARY MODEL */}
          <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-5 dark:border-brand-900/50 dark:bg-brand-950/30">
            <div className="mb-3 flex items-start gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-700 text-white">
                <MessageSquare size={18} />
              </div>
              <div>
                <h3 className="font-semibold text-brand-950 dark:text-brand-200">
                  Bước 2: Model Chính (Tạo nội dung chat tư vấn người mua)
                </h3>
                <p className="mt-0.5 text-xs text-brand-800/80 dark:text-brand-300/80">
                  Model này đọc prompt ban đầu + lập luận từ Model Thinking + Dữ liệu xe thực tế được trả về từ Tool Execution để tạo ra nội dung tư vấn chuẩn xác 100%, bọc trong các tag XML.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 pt-2">
              {providerSelect(provider, (next) => { setProvider(next); setModel(''); }, 'Nhà cung cấp cho Model Chính')}
              {modelSelect(model, setModel, models, 'Model ID Chính', 'primary-models', 'Ví dụ: pg-gemini-4-hydrogen hoặc gemini-1.5-flash')}
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Nhiệt độ (Temperature: 0 – 2)
                <input
                  type="number"
                  min={0}
                  max={2}
                  step={0.1}
                  value={Number.isNaN(temperature) ? '' : temperature}
                  onChange={(e) => setTemperature(e.target.value === '' ? NaN : Number(e.target.value))}
                  className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white p-2.5 text-sm shadow-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Giới hạn Token đầu ra (32 – 2048)
                <input
                  type="number"
                  min={32}
                  max={2048}
                  step={32}
                  value={Number.isNaN(maxOutputTokens) ? '' : maxOutputTokens}
                  onChange={(e) => setMaxOutputTokens(e.target.value === '' ? NaN : Number(e.target.value))}
                  className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white p-2.5 text-sm shadow-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
            </div>
            {modelsError && <p className="mt-2 text-xs text-amber-600">{modelsError}</p>}
          </div>

          {/* FALLBACK OPTION */}
          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="mb-2">
              <h4 className="font-semibold text-slate-900 dark:text-slate-100">Model Fallback dự phòng</h4>
              <p className="text-xs text-slate-500">Chỉ tự động kích hoạt khi mô hình chính gặp sự cố timeout hoặc hết hạn ngạch quota.</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 pt-2">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Provider Fallback
                <select
                  value={fallbackProvider}
                  onChange={(e) => {
                    setFallbackProvider(e.target.value as Provider | '');
                    setFallbackModel('');
                  }}
                  className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white p-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="">Tắt fallback</option>
                  {PROVIDERS.map((item) => (
                    <option key={item.id} value={item.id}>{item.label}</option>
                  ))}
                </select>
              </label>

              {fallbackProvider && (
                modelSelect(fallbackModel, setFallbackModel, fallbackModels, 'Model ID Fallback', 'fallback-models')
              )}
            </div>
            {fallbackModelsError && <p className="mt-2 text-xs text-amber-600">{fallbackModelsError}</p>}
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 pt-4 dark:border-slate-800">
            <p className="text-xs text-slate-500">
              Tất cả API Key được bảo mật an toàn trên backend server.
            </p>
            <button
              disabled={
                saving ||
                !model.trim() ||
                (!!fallbackProvider && !fallbackModel.trim()) ||
                Number.isNaN(temperature) ||
                temperature < 0 ||
                temperature > 2 ||
                !Number.isInteger(maxOutputTokens) ||
                maxOutputTokens < 32 ||
                maxOutputTokens > 2048
              }
              onClick={() => void save()}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800 disabled:opacity-50"
            >
              <Sparkles size={16} />
              {saving ? 'Đang lưu cấu hình…' : 'Lưu cài đặt 2-Stage AI'}
            </button>
          </div>
        </section>
      )}

      {saveError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-800 shadow-sm dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200"
        >
          {saveError}
        </div>
      )}

      {status && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900 shadow-sm dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
        >
          {status}
        </div>
      )}
    </div>
  );
}
