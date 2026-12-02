import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import {
  Bike,
  Check,
  ChevronRight,
  CircleAlert,
  Package,
  Phone,
  RefreshCw,
  Search,
} from 'lucide-react';

import { useApp } from '../../../context/AppContext';
import { useStaffServices } from '../../../services/staff/useStaffServices';
import {
  formatDateTime,
  formatOrderStatus,
  formatVnd,
  formatVehicleColor,
} from '../../../utils/formatters';
import { TRANSLATIONS } from '../../../utils/translations';
import type { ProductImageUploadResult, ProductPatch } from '../../../services/staff/contracts';
import type {
  ActivityEvent,
  CrmLead,
  ExceptionRequest,
  FollowUpOutcome,
  FollowUpTask,
  IndividualVehicle,
  InventoryHold,
  MotorbikeModel,
  OrderBooking,
  StaffAccount,
  SystemConfig,
} from '../../../types';

type Row =
  | IndividualVehicle
  | OrderBooking
  | MotorbikeModel
  | CrmLead
  | FollowUpTask
  | InventoryHold
  | ActivityEvent
  | StaffAccount
  | ExceptionRequest;

interface StaffActionField {
  key: string;
  label: string;
  type?: 'text' | 'email' | 'tel' | 'number' | 'textarea' | 'select' | 'confirm';
  options?: Array<{ value: string; label: string }>;
  required?: boolean;
  value?: string;
}

interface StaffActionForm {
  title: string;
  description?: string;
  submitLabel: string;
  fields: StaffActionField[];
  onSubmit: (values: Record<string, string>) => Promise<void>;
  danger?: boolean;
}

const PANEL_STYLE =
  'rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900';

const STATUS_LABELS: Record<string, { en: string; vi: string }> = {
  AVAILABLE: { en: 'Available', vi: 'Có sẵn' },
  RESERVED: { en: 'Held', vi: 'Đang giữ' },
  SOLD: { en: 'Sold', vi: 'Đã bán' },
  ACTIVE: { en: 'Active', vi: 'Đang hoạt động' },
  EXPIRED: { en: 'Expired', vi: 'Hết hạn' },
  RELEASED: { en: 'Released', vi: 'Đã nhả' },
  PENDING: { en: 'Pending', vi: 'Đang chờ' },
  COMPLETED: { en: 'Completed', vi: 'Hoàn tất' },
  APPROVED: { en: 'Approved', vi: 'Đã duyệt' },
  REJECTED: { en: 'Rejected', vi: 'Từ chối' },
  CANCELLED: { en: 'Cancelled', vi: 'Đã hủy' },
  INACTIVE: { en: 'Inactive', vi: 'Đã ngừng' },
  HANDOVER_REQUIRED: { en: 'Handover required', vi: 'Cần bàn giao' },
  CONTACTED: { en: 'Reached customer', vi: 'Đã liên hệ' },
  CALL_BACK: { en: 'Callback requested', vi: 'Khách hẹn gọi lại' },
  NO_ANSWER: { en: 'No answer', vi: 'Không nghe máy' },
  INVALID_PHONE: { en: 'Invalid phone', vi: 'SĐT không hợp lệ' },
  LOST_CUSTOMER: { en: 'Closed', vi: 'Đã đóng' },
};

const getStatusName = (status: string, en: boolean) =>
  STATUS_LABELS[status]?.[en ? 'en' : 'vi'] ?? status;

const getActivityLabel = (action: string, en: boolean) => {
  const labels: Record<string, [string, string]> = {
    VEHICLE_HELD: ['Đã giữ xe', 'Vehicle held'],
    VEHICLE_HOLD_RELEASED: ['Đã nhả xe', 'Vehicle hold released'],
    ORDER_CANCELLED_DEMO: ['Đã hủy đơn demo', 'Demo order cancelled'],
    PRODUCT_UPDATED: ['Đã cập nhật sản phẩm', 'Product updated'],
    INVENTORY_CREATED: ['Đã thêm VIN', 'VIN added'],
    INVENTORY_UPDATED: ['Đã cập nhật VIN', 'VIN updated'],
    INVENTORY_REMOVED: ['Đã gỡ VIN', 'VIN removed'],
    STAFF_CREATED: ['Đã thêm nhân viên', 'Seller added'],
    STAFF_UPDATED: ['Đã cập nhật nhân viên', 'Seller updated'],
    STAFF_DEACTIVATED: ['Đã bàn giao nhân viên', 'Seller deactivated'],
    LEAD_REASSIGNED: ['Đã đổi người phụ trách', 'Customer reassigned'],
    APPROVAL_REQUESTED: ['Đã gửi yêu cầu duyệt', 'Approval requested'],
    APPROVAL_APPROVED: ['Đã duyệt yêu cầu', 'Approval approved'],
    APPROVAL_REJECTED: ['Đã từ chối yêu cầu', 'Approval rejected'],
    SETTINGS_UPDATED: ['Đã cập nhật cấu hình', 'Settings updated'],
    CRM_CONTACTED: ['Đã liên hệ khách hàng', 'Customer contacted'],
    CRM_CALL_BACK: ['Khách yêu cầu gọi lại', 'Callback requested'],
    CRM_NO_ANSWER: ['Khách chưa nghe máy', 'No answer'],
    CRM_INVALID_PHONE: ['Đánh dấu số điện thoại lỗi', 'Phone marked invalid'],
    CRM_LOST_CUSTOMER: ['Đã đóng nhu cầu khách hàng', 'Customer marked lost'],
  };

  const statusAction = action.match(
    /^ORDER_(DEPOSITED|DOCS_PROCESSING|READY_FOR_HANDOVER|COMPLETED|CANCELLED)$/
  );

  return (
    labels[action]?.[en ? 1 : 0] ??
    (statusAction
      ? `${en ? 'Order moved to' : 'Đơn chuyển sang'} ${getStatusName(statusAction[1], en)}`
      : action.replaceAll('_', ' ').toLowerCase())
  );
};

const getStaffFailureText = (cause: unknown, en: boolean, fallback: string) => {
  const code =
    typeof cause === 'object' && cause !== null && 'code' in cause
      ? String((cause as { code: unknown }).code)
      : '';

  const messages: Record<string, [string, string]> = {
    VALIDATION: [
      'Kiểm tra lại các trường bắt buộc và giá trị đã nhập.',
      'Check the required fields and entered values.',
    ],
    NOT_FOUND: [
      'Không tìm thấy dữ liệu. Hãy tải lại trang.',
      'The requested record was not found. Refresh the page.',
    ],
    FORBIDDEN: [
      'Tài khoản hiện tại không có quyền thực hiện thao tác này.',
      'This account is not allowed to perform this action.',
    ],
    CONFLICT: [
      'Dữ liệu đã thay đổi hoặc đang được một đơn/phiên giữ sử dụng. Hãy tải lại và thử lại.',
      'This record changed or is tied to an active order/hold. Refresh and try again.',
    ],
    UNAVAILABLE: [
      'Dịch vụ demo hiện không khả dụng.',
      'The demo service is unavailable.',
    ],
    TEMPORARY: [
      'Đã xảy ra lỗi tạm thời. Hãy thử lại.',
      'A temporary error occurred. Try again.',
    ],
  };

  if (messages[code]) return messages[code][en ? 1 : 0];
  return cause instanceof Error && en ? cause.message : fallback;
};

export const StaffWorkflowPage = ({ page: pageOverride }: { page?: string }) => {
  const { language, role, currentUser, models } = useApp();
  const en = language === 'en';
  const t = TRANSLATIONS[language];
  const services = useStaffServices();
  const location = useLocation();
  const params = useParams();

  // Filters & Page Data
  const [query, setQuery] = useState('');
  const [searchText, setSearchText] = useState('');
  const [status, setStatus] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [inventoryPage, setInventoryPage] = useState(1);
  const [inventoryTotal, setInventoryTotal] = useState(0);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const requestId = useRef(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Modals & Sub-forms
  const [selected, setSelected] = useState<IndividualVehicle | null>(null);
  const [productEditor, setProductEditor] = useState<MotorbikeModel | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');

  // CRM Follow-up State
  const [outcomeTask, setOutcomeTask] = useState<FollowUpTask | null>(null);
  const [outcome, setOutcome] = useState<FollowUpOutcome>('CONTACTED');
  const [callbackDate, setCallbackDate] = useState('');
  const [note, setNote] = useState('');

  // Exception / Approvals State
  const [reason, setReason] = useState('');
  const [approvalOpen, setApprovalOpen] = useState(false);
  const [approvalType, setApprovalType] = useState<'DISCOUNT' | 'HOLD_EXTENSION'>('DISCOUNT');
  const [approvalVehicleId, setApprovalVehicleId] = useState('');
  const [approvalAmount, setApprovalAmount] = useState('');

  // Admin Config & Entities
  const [config, setConfig] = useState<SystemConfig | null>(null);
  const [createVinOpen, setCreateVinOpen] = useState(false);
  const [newVin, setNewVin] = useState('');
  const [newColor, setNewColor] = useState('');
  const [newModelId, setNewModelId] = useState('');
  const [createStaffOpen, setCreateStaffOpen] = useState(false);
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [sellerAccounts, setSellerAccounts] = useState<StaffAccount[]>([]);
  const [leadOwners, setLeadOwners] = useState<Record<string, string>>({});

  // Dynamic Generic Action Form
  const [actionForm, setActionForm] = useState<StaffActionForm | null>(null);
  const [actionValues, setActionValues] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState('');
  const [actionSaving, setActionSaving] = useState(false);

  const page =
    pageOverride ??
    (location.pathname.replace(/\/$/, '').split('/').slice(2).join('/') ||
      (role === 'ADMIN' ? 'admin/overview' : 'seller/today'));
  const isCrmWorkflow = page.includes('customers') || page === 'admin/leads';

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(searchText.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [searchText]);
  useEffect(() => { setInventoryPage(1); }, [query, status, categoryFilter]);

  const title = useMemo(() => {
    const key = page.includes('today')
      ? 'staffToday'
      : page.includes('inventory')
        ? 'staffInventory'
        : isCrmWorkflow
          ? page === 'admin/leads' ? 'staffLeads' : 'staffCustomers'
          : page.includes('orders')
            ? 'staffOrders'
            : page.includes('products')
              ? 'staffProducts'
              : page.includes('staff')
                ? 'staffTeam'
                : page.includes('approvals')
                  ? 'staffApprovals'
                  : page.includes('activity')
                    ? 'staffActivity'
                    : page.includes('settings')
                      ? 'staffSettings'
                      : 'staffOverview';
    return t[key];
  }, [page, t]);

  const load = useCallback(async () => {
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError('');

    try {
      let data: Row[] = [];

      if (page.includes('inventory')) {
        const result = await services.inventory.listPage({
          query,
          status: status ? (status as IndividualVehicle['status']) : undefined,
          category: categoryFilter ? (categoryFilter as MotorbikeModel['category']) : undefined,
          page: inventoryPage,
          pageSize: 20,
        });
        data = result.data;
        setInventoryTotal(result.total);
      } else if (page.includes('orders')) {
        if (params.orderId) {
          const order = await services.orders.byId(params.orderId);
          data = order ? [order] : [];
        } else {
          data = await services.orders.list({
            assignedSellerId: role === 'SALE' ? currentUser?.id : undefined,
            query,
          });
        }
      } else if (page.includes('products')) {
        if (params.productId) {
          const product = await services.products.byId(params.productId);
          data = product ? [product] : [];
        } else {
          data = await services.products.list(query);
        }
      } else if (isCrmWorkflow) {
        if (params.customerId) {
          const lead = await services.crm.leads.byId(params.customerId);
          const tasks = await services.crm.tasks.list({
            ownerId: role === 'SALE' ? currentUser?.id : undefined,
          });
          data = [
            ...(lead ? [lead] : []),
            ...tasks.filter((task) => task.leadId === params.customerId),
          ];
        } else {
          data = await services.crm.leads.list({
            query,
            status: status ? (status as CrmLead['status']) : undefined,
            ownerSellerId: role === 'SALE' ? currentUser?.id : undefined,
          });
        }
      } else if (page.includes('today')) {
        const [tasks, holds, leads, approvals] = await Promise.all([
          services.crm.tasks.list({ ownerId: currentUser?.id, status: 'PENDING' }),
          services.holds.list({ sellerId: currentUser?.id, status: 'ACTIVE' }),
          services.crm.leads.list({ ownerSellerId: currentUser?.id }),
          services.approvals.list(),
        ]);
        data = [...tasks, ...holds, ...leads, ...approvals];
      } else if (page.includes('approvals')) {
        data = await services.approvals.list();
      } else if (page.includes('activity')) {
        data = await services.activity.list();
      } else if (page.includes('staff')) {
        data = await services.staff.list();
      } else if (page.includes('overview')) {
        data = await services.orders.list({ query });
      } else if (page.includes('settings')) {
        setConfig(await services.settings.read());
        data = [];
      }

      if (currentRequest === requestId.current) setRows(data);
    } catch (cause) {
      if (currentRequest === requestId.current) setError(
        getStaffFailureText(
          cause,
          en,
          en ? 'Could not load this workspace.' : 'Không thể tải dữ liệu khu vực này.'
        )
      );
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [
    services,
    page,
    inventoryPage,
    query,
    status,
    categoryFilter,
    role,
    currentUser?.id,
    params.customerId,
    params.orderId,
    params.productId,
    en,
  ]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (role !== 'ADMIN' || !isCrmWorkflow) return;
    let active = true;
    void services.staff.list().then((staff) => {
      if (active) setSellerAccounts(staff.filter((item) => item.account.role === 'SALE' && item.status === 'ACTIVE'));
    }).catch(() => undefined);
    return () => { active = false; };
  }, [services, role, page, isCrmWorkflow]);

  const vehicleDetail = page.includes('inventory') && params.vinId;
  const detailVehicle = vehicleDetail
    ? rows.find(
        (item): item is IndividualVehicle =>
          'vinNumber' in item && item.id === params.vinId
      )
    : null;

  const holdVehicle = async () => {
    if (!selected) return;
    try {
      await services.holds.create({
        vehicleId: selected.id,
        customerName,
        customerPhone,
      });
      setNotice(en ? 'Vehicle held for four hours.' : 'Đã giữ xe trong 4 giờ.');
      setSelected(null);
      setCustomerName('');
      setCustomerPhone('');
      await load();
    } catch (cause) {
      setError(
        getStaffFailureText(
          cause,
          en,
          en ? 'Could not hold vehicle.' : 'Không thể giữ xe.'
        )
      );
      await load();
    }
  };

  const release = async (holdId: string) => {
    try {
      await services.holds.release(holdId);
      setNotice(en ? 'Hold released.' : 'Đã nhả giữ xe.');
      await load();
    } catch (cause) {
      setError(
        getStaffFailureText(
          cause,
          en,
          en
            ? 'Hold changed. Reloaded current status.'
            : 'Trạng thái giữ xe đã thay đổi. Đã tải lại.'
        )
      );
      await load();
    }
  };

  const openActionForm = (form: StaffActionForm) => {
    setActionError('');
    setActionForm(form);
    setActionValues(
      Object.fromEntries(form.fields.map((field) => [field.key, field.value ?? '']))
    );
  };

  const submitActionForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!actionForm) return;

    setActionSaving(true);
    setActionError('');

    try {
      await actionForm.onSubmit(actionValues);
      setActionForm(null);
      setActionValues({});
    } catch (cause) {
      setActionError(
        getStaffFailureText(
          cause,
          en,
          en ? 'The action could not be completed.' : 'Không thể hoàn tất thao tác.'
        )
      );
    } finally {
      setActionSaving(false);
    }
  };

  // Section Headers & Common Controls
  const intro = (
    <header className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <p className="text-xs font-bold uppercase tracking-[.16em] text-blue-700">
          RevHub / {role === 'ADMIN' ? 'Admin' : 'Seller'}
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-500">{t.staffDemoNotice}</p>
      </div>

      <button
        onClick={() => void load()}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
      >
        <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
        {en ? 'Refresh' : 'Tải lại'}
      </button>
    </header>
  );

  const search = (
    <div className={`${PANEL_STYLE} mb-4 grid gap-3 p-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:p-4`}>
      <label className="relative min-w-0 flex-1">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <input
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          placeholder={page.includes('inventory') ? (en ? 'Search VIN...' : 'Tìm theo số VIN...') : isCrmWorkflow ? (en ? 'Search name or phone...' : 'Tìm tên hoặc số điện thoại...') : (en ? 'Search VIN, name, order...' : 'Tìm VIN, tên, đơn hàng...')}
          className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900"
        />
      </label>

      {(page.includes('inventory') || isCrmWorkflow) && (
        <select
          aria-label={en ? 'Filter by status' : 'Lọc theo trạng thái'}
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900 sm:w-auto"
        >
          <option value="">{en ? 'All statuses' : 'Tất cả trạng thái'}</option>
          {(page.includes('inventory') ? ['AVAILABLE', 'RESERVED', 'SOLD'] : ['ACTIVE', 'INVALID_PHONE', 'LOST_CUSTOMER']).map((s) => (
            <option key={s} value={s}>{getStatusName(s, en)}</option>
          ))}
        </select>
      )}

      {page.includes('inventory') && (
        <>
          <select
            aria-label={en ? 'Filter by vehicle type' : 'Lọc theo loại xe'}
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900 sm:w-auto"
          >
            <option value="">{en ? 'All types' : 'Tất cả loại xe'}</option>
            <option value="SCOOTER">{en ? 'Scooter' : 'Xe tay ga'}</option>
            <option value="UNDERBONE">{en ? 'Underbone' : 'Xe số'}</option>
            <option value="MANUAL">{en ? 'Manual clutch' : 'Xe côn tay'}</option>
            <option value="ELECTRIC">{en ? 'Electric' : 'Xe điện'}</option>
          </select>
        </>
      )}
    </div>
  );

  const renderRow = (item: Row) => {
    // 1. Vehicle Row
    if ('modelName' in item) {
      return (
        <article key={item.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                <Bike className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="truncate font-semibold">{item.modelName}</p>
                <p className="mt-1 font-mono text-xs text-slate-500">{item.vinNumber}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {formatVehicleColor(item.color, language)}
                  {item.heldByUser ? ` · ${item.heldByUser}` : ''}
                </p>
              </div>
            </div>

            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                item.status === 'AVAILABLE'
                  ? 'bg-emerald-50 text-emerald-700'
                  : item.status === 'RESERVED'
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-slate-100 text-slate-600'
              }`}
            >
              {getStatusName(item.status, en)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800 sm:min-w-64 sm:justify-end sm:border-0 sm:pt-0">
            {item.heldExpiresAt ? (
              <span className="text-xs text-slate-500">
                {en ? 'Until' : 'Hết hạn'} {formatDateTime(item.heldExpiresAt, language)}
              </span>
            ) : (
              <span />
            )}

            <div className="flex gap-2">
              {item.status === 'AVAILABLE' && role === 'SALE' && (
                <button
                  onClick={() => setSelected(item)}
                  className="min-h-10 rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white"
                >
                  {en ? 'Hold vehicle' : 'Giữ xe'}
                </button>
              )}
              <Link
                to={`/staff/${role === 'ADMIN' ? 'admin' : 'seller'}/inventory/${item.id}`}
                className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-slate-200 px-3 text-xs font-semibold dark:border-slate-700"
              >
                {en ? 'Details' : 'Chi tiết'}
                <ChevronRight className="size-3.5" />
              </Link>
            </div>
          </div>
        </article>
      );
    }

    // 2. Order Row
    if ('orderCode' in item) {
      const orderBreakdown: Array<[string, number]> = [
        [en ? 'Listed price snapshot' : 'Giá xe tại thời điểm đặt', item.basePrice],
        [en ? 'Registration fee' : 'Phí trước bạ', item.registrationFee],
        [en ? 'License plate fee' : 'Phí biển số', item.licensePlateFee],
        [en ? 'Insurance' : 'Bảo hiểm', item.insuranceFee],
        [en ? 'Delivery' : 'Giao xe', item.deliveryFee],
        [en ? 'Service' : 'Dịch vụ', item.serviceFee],
        [en ? 'Order total' : 'Tổng đơn hàng', item.totalPrice],
      ];

      return (
        <article key={item.id} className={`${PANEL_STYLE} p-4`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <Link
                to={`/staff/${role === 'ADMIN' ? 'admin' : 'seller'}/orders/${item.id}`}
                className="font-semibold text-blue-700 hover:underline"
              >
                {item.orderCode} · {item.userName}
              </Link>
              <p className="mt-1 text-sm text-slate-500">
                {item.vehicleModelName} · {formatVehicleColor(item.color, language)}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                {formatDateTime(item.createdAt, language)} · {item.userPhone}
              </p>
            </div>

            <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
              {formatOrderStatus(item.status, language)}
            </span>
          </div>

          <p className="mt-3 border-t border-slate-100 pt-3 text-sm font-semibold dark:border-slate-800">
            {formatVnd(item.depositAmount, language)}{' '}
            <span className="font-normal text-slate-500">
              {item.status === 'PENDING' ? (en ? 'deposit due' : 'cọc cần thanh toán') : (en ? 'deposit paid' : 'đã thanh toán cọc')}
            </span>
          </p>
          <p className="mt-2 text-sm">{en ? 'Balance due at dealership' : 'Còn phải trả tại đại lý'}: <strong>{formatVnd(item.remainingBalance ?? Math.max(0, item.totalPrice - item.depositAmount), language)}</strong></p>
          {item.appointmentDate && <p className="mt-1 text-sm text-slate-600">{en ? 'Appointment' : 'Lịch hẹn'}: {formatDateTime(item.appointmentDate, language)}</p>}

          {params.orderId && (
            <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-sm dark:border-slate-800">
              {orderBreakdown.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3">
                  <span className="text-slate-500">{label}</span>
                  <span className="font-medium">{formatVnd(value, language)}</span>
                </div>
              ))}
            </div>
          )}

          {params.orderId && (
            <OrderProgress
              status={item.status}
              language={language}
              createdAt={item.createdAt}
            />
          )}

          {(role === 'ADMIN' || role === 'SALE') && !['COMPLETED', 'CANCELLED'].includes(item.status) && (
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                disabled={item.status === 'PENDING' || item.status === 'DEPOSITED'}
                onClick={async () => {
                  const next: Record<OrderBooking['status'], OrderBooking['status'] | undefined> = {
                    PENDING: undefined,
                    DEPOSITED: undefined,
                    DOCS_PROCESSING: 'READY_FOR_HANDOVER',
                    READY_FOR_HANDOVER: 'COMPLETED',
                    COMPLETED: undefined,
                    CANCELLED: undefined,
                  };

                  try {
                    if (!next[item.status]) return;
                    await services.orders.updateStatus(item.id, next[item.status]!);
                    setNotice(en ? 'Order status updated.' : 'Đã cập nhật trạng thái đơn.');
                    await load();
                  } catch (cause) {
                    setError(cause instanceof Error ? cause.message : '');
                  }
                }}
                className="min-h-10 rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white disabled:opacity-40"
              >
                {en ? 'Advance order' : 'Chuyển bước đơn hàng'}
              </button>

              {item.status === 'PENDING' && <button
                onClick={() =>
                  openActionForm({
                    title: en ? 'Cancel pending order' : 'Hủy đơn đang chờ thanh toán',
                    description: en
                      ? 'This expires the pending checkout and releases its temporary VIN hold.'
                      : 'Thao tác sẽ hết hạn phiên thanh toán và nhả VIN đang giữ tạm.',
                    fields: [
                      {
                        key: 'reason',
                        label: en ? 'Cancellation reason' : 'Lý do hủy',
                        type: 'textarea',
                        required: true,
                      },
                    ],
                    submitLabel: en ? 'Cancel pending order' : 'Hủy đơn chờ',
                    danger: true,
                    onSubmit: async (values) => {
                      await services.orders.cancelOrRefundDemo(item.id, {
                        reason: values.reason.trim(),
                      });
                      setNotice(
                        en
                          ? 'Pending order cancelled and temporary hold released.'
                          : 'Đã hủy đơn đang chờ và nhả xe khỏi giữ tạm.'
                      );
                      await load();
                    },
                  })
                }
                className="min-h-10 rounded-lg border border-rose-200 px-3 text-xs font-semibold text-rose-700"
              >
                {en ? 'Cancel demo' : 'Hủy demo'}
              </button>}
            </div>
          )}

          {['ADMIN', 'SALE'].includes(role) && item.status === 'DEPOSITED' && (
            <button onClick={async () => {
              const amount = item.remainingBalance ?? Math.max(0, item.totalPrice - item.depositAmount);
              if (!window.confirm(en ? `Record ${formatVnd(amount, language)} received at the dealership?` : `Xác nhận đã thu ${formatVnd(amount, language)} trực tiếp tại đại lý?`)) return;
              try {
                const keyName = `revhub.dealer-payment.${item.id}`;
                let key = sessionStorage.getItem(keyName);
                if (!key) { key = crypto.randomUUID(); sessionStorage.setItem(keyName, key); }
                await services.orders.recordBalancePayment(item.id, key);
                sessionStorage.removeItem(keyName);
                setNotice(en ? 'Dealer balance recorded; order moved to paperwork.' : 'Đã ghi nhận thanh toán tại đại lý; đơn chuyển sang làm giấy tờ.');
                await load();
              } catch (cause) { setError(getStaffFailureText(cause, en, en ? 'Could not record payment.' : 'Chưa ghi nhận được khoản thanh toán.')); }
            }} className="mt-3 min-h-10 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white">
              {en ? `Record dealership balance · ${formatVnd(item.remainingBalance ?? Math.max(0, item.totalPrice - item.depositAmount), language)}` : `Ghi nhận số dư tại đại lý · ${formatVnd(item.remainingBalance ?? Math.max(0, item.totalPrice - item.depositAmount), language)}`}
            </button>
          )}
        </article>
      );
    }

    // 3. Product Model Row
    if ('image' in item) {
      return (
        <article
          key={item.id}
          className={`${PANEL_STYLE} flex flex-wrap items-center gap-4 p-4`}
        >
          <img src={item.image} alt="" className="size-16 rounded-xl object-cover" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">
              {language === 'en' ? item.nameEn || item.name : item.name}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {formatVnd(item.basePrice, language)} · {en ? 'stock' : 'tồn kho'}{' '}
              {item.stockAvailable}
            </p>
          </div>

          <span className="rounded-full bg-slate-100 px-2 py-1 text-xs">
            {item.isActive
              ? en ? 'Listed' : 'Đang bán'
              : en ? 'Discontinued' : 'Ngưng bán'}
          </span>

          {role === 'ADMIN' && (
            <button
              onClick={() => setProductEditor(item)}
              className="min-h-10 rounded-lg border border-slate-200 px-3 text-xs font-semibold dark:border-slate-700"
            >
              {en ? 'Edit product' : 'Sửa sản phẩm'}
            </button>
          )}
        </article>
      );
    }

    // 4. CRM Lead Row
    if ('phone' in item && 'relatedOrderIds' in item) {
      return (
        <article key={item.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold">{item.name}</p>
              <p className="mt-1 flex items-center gap-1 text-sm text-slate-500">
                <Phone className="size-3.5" />
                {item.phone}
              </p>
            </div>
            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${item.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : item.status === 'INVALID_PHONE' ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>
              {getStatusName(item.status, en)}
            </span>
          </div>

          <p className="mt-3 text-xs text-slate-500">
            {en ? 'Assigned orders' : 'Đơn liên quan'}: {item.relatedOrderIds.length || '—'}
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href={`tel:${item.phone}`}
              className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white"
            >
              <Phone className="size-3.5" />
              {en ? 'Call' : 'Gọi khách'}
            </a>
            <Link
              to={role === 'ADMIN' ? `/staff/admin/leads/${item.id}` : `/staff/seller/customers/${item.id}`}
              className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-slate-200 px-3 text-xs font-semibold dark:border-slate-700"
            >
              {en ? 'View contact history' : 'Xem lịch sử chăm sóc'}
              <ChevronRight className="size-3.5" />
            </Link>

            {role === 'ADMIN' && (
              <>
                <select
                  aria-label={en ? 'Assign seller' : 'Giao nhân viên phụ trách'}
                  value={leadOwners[item.id] ?? item.ownerSellerId ?? ''}
                  onChange={(event) =>
                    setLeadOwners((current) => ({
                      ...current,
                      [item.id]: event.target.value,
                    }))
                  }
                  className="min-h-10 min-w-32 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="">{en ? 'Unassigned' : 'Chưa giao'}</option>
                  {sellerAccounts.map((staff) => (
                    <option key={staff.account.id} value={staff.account.id}>
                      {staff.account.name}
                    </option>
                  ))}
                </select>

                <button
                  disabled={
                    !leadOwners[item.id] || leadOwners[item.id] === item.ownerSellerId
                  }
                  onClick={async () => {
                    try {
                      await services.crm.leads.reassign(item.id, leadOwners[item.id]);
                      setNotice(
                        en
                          ? 'Customer ownership updated.'
                          : 'Đã cập nhật nhân viên phụ trách.'
                      );
                      await load();
                    } catch (cause) {
                      setError(cause instanceof Error ? cause.message : '');
                    }
                  }}
                  className="min-h-10 rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white disabled:opacity-40"
                >
                  {en ? 'Reassign' : 'Bàn giao'}
                </button>
              </>
            )}
          </div>
        </article>
      );
    }

    // 5. Follow-up Task Row (checked)
    if ('dueAt' in item) {
      return (
        <article key={item.id} className={`${PANEL_STYLE} p-4`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-semibold">{item.description}</p>
              <p className="mt-1 text-xs text-slate-500">
                {formatDateTime(item.dueAt, language)} · {en ? 'attempt' : 'lần liên hệ'}{' '}
                {item.attempts + 1}
                {item.lastOutcome ? ` · ${getStatusName(item.lastOutcome, en)}` : ''}
              </p>
            </div>

            <button
              onClick={() => {
                setOutcomeTask(item);
                setOutcome('CONTACTED');
                setCallbackDate('');
                setNote('');
              }}
              className="min-h-10 rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white"
            >
              <Check className="mr-1 inline size-3.5" />
              {en ? 'Record' : 'Ghi nhận'}
            </button>
          </div>
        </article>
      );
    }

    // 6. Inventory Hold Row
    if ('expiresAt' in item && 'vehicleId' in item && 'customerName' in item) {
      return (
        <article
          key={item.id}
          className={`${PANEL_STYLE} flex items-center justify-between gap-3 p-4`}
        >
          <div>
            <p className="font-semibold">{item.customerName}</p>
            <p className="mt-1 text-xs text-slate-500">
              {en ? 'Hold ends' : 'Giữ xe đến'} {formatDateTime(item.expiresAt, language)}
            </p>
          </div>

          <button
            onClick={() => void release(item.id)}
            className="min-h-10 rounded-lg border border-slate-200 px-3 text-xs font-semibold dark:border-slate-700"
          >
            {en ? 'Release' : 'Nhả xe'}
          </button>
        </article>
      );
    }

    // 7. Staff Account Row
    if ('account' in item) {
      return (
        <article key={item.account.id} className={`${PANEL_STYLE} p-4`}>
          <p className="font-semibold">{item.account.name}</p>
          <p className="mt-1 text-sm text-slate-500">
            {item.account.email} · {item.account.phone}
          </p>

          <div className="mt-3 flex gap-2 text-xs">
            <span className="rounded-full bg-blue-50 px-2.5 py-1 text-blue-700">
              {item.account.role}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1">
              {getStatusName(item.status, en)}
            </span>
          </div>

          <p className="mt-2 text-xs text-slate-500">
            {en ? 'Assigned leads' : 'Khách đang phụ trách'}: {item.assignedLeadIds.length}
          </p>

          {role === 'ADMIN' && item.account.role === 'SALE' && item.status === 'ACTIVE' && (
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                onClick={() =>
                  openActionForm({
                    title: en ? 'Edit Seller profile' : 'Sửa hồ sơ nhân viên',
                    fields: [
                      {
                        key: 'name',
                        label: en ? 'Name' : 'Họ tên',
                        type: 'text',
                        value: item.account.name,
                        required: true,
                      },
                      {
                        key: 'email',
                        label: 'Email',
                        type: 'email',
                        value: item.account.email,
                        required: true,
                      },
                      {
                        key: 'phone',
                        label: en ? 'Phone' : 'Số điện thoại',
                        type: 'tel',
                        value: item.account.phone,
                        required: true,
                      },
                    ],
                    submitLabel: en ? 'Save changes' : 'Lưu thay đổi',
                    onSubmit: async (values) => {
                      await services.staff.update(item.account.id, values);
                      setNotice(
                        en ? 'Seller profile updated.' : 'Đã cập nhật hồ sơ nhân viên.'
                      );
                      await load();
                    },
                  })
                }
                className="min-h-10 rounded-lg border border-slate-200 px-3 text-xs font-semibold dark:border-slate-700"
              >
                {en ? 'Edit' : 'Sửa'}
              </button>

              <button
                onClick={async () => {
                  const eligible = (rows as StaffAccount[]).filter(
                    (candidate) =>
                      candidate.account.role === 'SALE' &&
                      candidate.account.id !== item.account.id &&
                      candidate.status === 'ACTIVE'
                  );

                  if (!eligible.length) {
                    setError(
                      en
                        ? 'Add another active seller before handover.'
                        : 'Cần có một nhân viên bán hàng khác đang hoạt động để bàn giao.'
                    );
                    return;
                  }

                  const holds = await services.holds.list({
                    sellerId: item.account.id,
                    status: 'ACTIVE',
                  });

                  openActionForm({
                    title: en
                      ? 'Hand over Seller assignments'
                      : 'Bàn giao khách phụ trách',
                    description: en
                      ? `This will reassign ${item.assignedLeadIds.length} leads and release ${holds.length} active vehicle holds.`
                      : `Thao tác chuyển ${item.assignedLeadIds.length} khách và nhả ${holds.length} xe đang được giữ.`,
                    fields: [
                      {
                        key: 'replacement',
                        label: en ? 'Replacement Seller' : 'Nhân viên nhận bàn giao',
                        type: 'select',
                        required: true,
                        options: eligible.map((candidate) => ({
                          value: candidate.account.id,
                          label: candidate.account.name,
                        })),
                      },
                      {
                        key: 'confirm',
                        label: en
                          ? 'I understand active vehicle holds will be released.'
                          : 'Tôi hiểu các lượt giữ xe đang mở sẽ được nhả.',
                        type: 'confirm',
                        required: true,
                      },
                    ],
                    submitLabel: en ? 'Hand over and deactivate' : 'Bàn giao và ngừng',
                    danger: true,
                    onSubmit: async (values) => {
                      await services.staff.deactivateWithHandover(item.account.id, {
                        replacementSellerId: values.replacement,
                        releaseHoldIds: holds.map((hold) => hold.id),
                      });
                      setNotice(
                        en
                          ? 'Seller deactivated and assignments handed over.'
                          : 'Đã ngừng tài khoản và bàn giao các khách đang phụ trách.'
                      );
                      await load();
                    },
                  });
                }}
                className="min-h-10 rounded-lg border border-rose-200 px-3 text-xs font-semibold text-rose-700"
              >
                {en ? 'Handover & deactivate' : 'Bàn giao & ngừng'}
              </button>
            </div>
          )}
        </article>
      );
    }

    // 8. Exception Request Row
    if ('expiresAt' in item && 'requestedValue' in item) {
      return (
        <article key={item.id} className={`${PANEL_STYLE} p-4`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-semibold">
                {item.type === 'DISCOUNT'
                  ? en ? 'Discount request' : 'Đề nghị giảm giá'
                  : en ? 'Hold extension' : 'Gia hạn giữ xe'}
              </p>
              <p className="mt-1 text-sm text-slate-500">{item.reason}</p>
              <p className="mt-2 text-xs text-slate-500">
                {item.type === 'HOLD_EXTENSION'
                  ? `+${item.requestedValue} ${en ? 'hours' : 'giờ'}`
                  : formatVnd(item.requestedValue, language)} ·{' '}
                {formatDateTime(item.expiresAt, language)}
              </p>
            </div>

            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs">
              {getStatusName(item.status, en)}
            </span>
          </div>

          {role === 'ADMIN' && item.status === 'PENDING' && (
            <div className="mt-3 flex gap-2">
              <button
                onClick={async () => {
                  try {
                    await services.approvals.decide(item.id, 'APPROVED');
                    setNotice(en ? 'Request approved.' : 'Đã duyệt yêu cầu.');
                    await load();
                  } catch (cause) {
                    setError(cause instanceof Error ? cause.message : '');
                    await load();
                  }
                }}
                className="min-h-10 rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white"
              >
                {en ? 'Approve' : 'Duyệt'}
              </button>

              <button
                onClick={() =>
                  openActionForm({
                    title: en ? 'Reject approval request' : 'Từ chối yêu cầu duyệt',
                    fields: [
                      {
                        key: 'reason',
                        label: en ? 'Reason' : 'Lý do',
                        type: 'textarea',
                        required: true,
                      },
                    ],
                    submitLabel: en ? 'Reject request' : 'Từ chối yêu cầu',
                    danger: true,
                    onSubmit: async (values) => {
                      await services.approvals.decide(
                        item.id,
                        'REJECTED',
                        values.reason.trim()
                      );
                      setNotice(en ? 'Request rejected.' : 'Đã từ chối yêu cầu.');
                      await load();
                    },
                  })
                }
                className="min-h-10 rounded-lg border border-slate-200 px-3 text-xs font-semibold dark:border-slate-700"
              >
                {en ? 'Reject' : 'Từ chối'}
              </button>
            </div>
          )}
        </article>
      );
    }

    // 9. Activity Event Row
    if ('occurredAt' in item) {
      return (
        <article key={item.id} className={`${PANEL_STYLE} p-4`}>
          <p className="font-semibold">{item.summary}</p>
          <p className="mt-1 text-xs text-slate-500">
            {getActivityLabel(item.action, en)} ·{' '}
            {item.entityType.replaceAll('_', ' ').toLowerCase()} ·{' '}
            {formatDateTime(item.occurredAt, language)}
          </p>
        </article>
      );
    }

    return (
      <article key={JSON.stringify(item)} className={`${PANEL_STYLE} p-4`}>
        {JSON.stringify(item)}
      </article>
    );
  };

  const isInventory = page.includes('inventory');
  const isToday = page.includes('today');
  const isOverview = page.includes('overview');

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {intro}

      {/* Global Alerts */}
      {notice && (
        <div
          role="status"
          className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
        >
          {notice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200"
        >
          <span className="flex items-center gap-2">
            <CircleAlert className="size-4" />
            {error}
          </span>
          <button onClick={() => void load()} className="font-bold underline">
            {en ? 'Retry' : 'Thử lại'}
          </button>
        </div>
      )}

      {/* Overview Stats */}
      {isOverview && (
        <>
          <div className="mb-2 grid gap-3 sm:grid-cols-3">
            <Stat
              label={en ? 'Demo deposits confirmed' : 'Tiền cọc demo đã xác nhận'}
              value={formatVnd(
                (rows as OrderBooking[])
                  .filter((order) => !['PENDING', 'CANCELLED'].includes(order.status))
                  .reduce((sum, order) => sum + order.depositAmount, 0),
                language
              )}
            />
            <Stat
              label={en ? 'All orders' : 'Tổng đơn hàng'}
              value={String(rows.length)}
            />
            <Stat
              label={en ? 'Vehicle models' : 'Mẫu xe'}
              value={String(models.length)}
            />
          </div>
          <p className="mb-5 text-xs text-slate-500">
            {en
              ? 'Deposit total sums orders at DEPOSITED or later and excludes pending/cancelled orders. It covers all loaded backend orders, with no date filter.'
              : 'Tổng cọc cộng các đơn từ trạng thái đã xác nhận cọc trở đi, loại đơn đang chờ và đã hủy. Số liệu lấy từ các đơn đã tải, không lọc thời gian.'}
          </p>
        </>
      )}

      {/* Today Stats */}
      {isToday && (
        <div className="mb-5 grid gap-3 sm:grid-cols-3">
          <Stat
            label={en ? 'Follow-ups due' : 'Việc cần chăm sóc'}
            value={String(
              rows.filter((item): item is FollowUpTask => 'dueAt' in item).length
            )}
          />
          <Stat
            label={en ? 'Active holds' : 'Xe đang giữ'}
            value={String(
              rows.filter((item): item is InventoryHold => 'expiresAt' in item && !('requestedValue' in item)).length
            )}
          />
          <Stat
            label={en ? 'Assigned customers' : 'Khách được giao'}
            value={String(
              rows.filter((item): item is CrmLead => 'relatedOrderIds' in item).length
            )}
          />
        </div>
      )}

      {isToday && role === 'SALE' && (
        <div className="mb-4">
          <button
            onClick={() => {
              setApprovalOpen(true);
              setReason('');
              setApprovalAmount('');
              setApprovalVehicleId('');
            }}
            className="min-h-11 rounded-xl border border-blue-200 bg-white px-4 text-sm font-semibold text-blue-800 dark:border-blue-900 dark:bg-slate-900 dark:text-blue-200"
          >
            {en ? 'Request an exception' : 'Gửi yêu cầu ngoại lệ'}
          </button>
        </div>
      )}

      {/* Filters & Search */}
      {(isInventory ||
        page.includes('orders') ||
        page.includes('products') ||
        isCrmWorkflow) &&
        search}
      {loading && rows.length > 0 && (isInventory || isCrmWorkflow) && (
        <p className="-mt-2 mb-3 flex items-center gap-2 text-xs text-slate-500" role="status">
          <span className="size-1.5 animate-pulse rounded-full bg-blue-600" />
          {en ? 'Updating results…' : 'Đang cập nhật kết quả…'}
        </p>
      )}
      {!loading && (isInventory || (isCrmWorkflow && !params.customerId)) && (
        <p className="-mt-2 mb-3 text-xs text-slate-500">
          {rows.length} {en ? 'results' : 'kết quả'}
        </p>
      )}

      {/* Inventory Removal / Creation Admin Controls */}
      {isInventory && role === 'ADMIN' && (
        <div className="mb-4">
          <button
            onClick={() => {
              setNewModelId(models[0]?.id ?? '');
              setCreateVinOpen(true);
            }}
            className="min-h-11 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white"
          >
            {en ? 'Add vehicle fixture' : 'Thêm xe demo'}
          </button>

          <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-semibold">
              {en ? 'Inventory removal controls' : 'Thao tác gỡ xe khỏi kho'}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {en
                ? 'Vehicles linked to an active hold or open order cannot be removed.'
                : 'Xe đang có lượt giữ hoặc đơn chưa hoàn tất sẽ bị khóa thao tác gỡ.'}
            </p>

            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {rows
                .filter((row): row is IndividualVehicle => 'modelName' in row)
                .map((vehicle) => (
                  <div
                    key={vehicle.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                  >
                    <div>
                      <p className="text-sm font-medium">{vehicle.vinNumber}</p>
                      <p className="text-xs text-slate-500">
                        {vehicle.modelName} · {getStatusName(vehicle.status, en)}
                      </p>
                    </div>

                    <button
                      onClick={() =>
                        openActionForm({
                          title: en
                            ? 'Remove vehicle from demo stock'
                            : 'Gỡ xe khỏi kho demo',
                          description: en
                            ? `VIN ${vehicle.vinNumber}. Active holds and open orders will block removal.`
                            : `VIN ${vehicle.vinNumber}. Xe đang giữ hoặc có đơn mở sẽ không thể gỡ.`,
                          fields: [
                            {
                              key: 'confirm',
                              label: en
                                ? 'I understand this removes the vehicle fixture from this session.'
                                : 'Tôi hiểu thao tác này sẽ gỡ xe demo khỏi tồn kho trong phiên.',
                              type: 'confirm',
                              required: true,
                            },
                          ],
                          submitLabel: en ? 'Remove vehicle' : 'Gỡ xe',
                          danger: true,
                          onSubmit: async () => {
                            await services.inventory.deactivate(vehicle.id);
                            setNotice(
                              en
                                ? 'Vehicle removed from demo stock.'
                                : 'Đã gỡ xe khỏi tồn kho demo.'
                            );
                            await load();
                          },
                        })
                      }
                      className="min-h-10 rounded-lg border border-rose-200 px-3 text-xs font-semibold text-rose-700"
                    >
                      {en ? 'Remove' : 'Gỡ xe'}
                    </button>
                  </div>
                ))}
            </div>
          </section>
        </div>
      )}

      {/* Staff Management Form */}
      {page === 'admin/staff' && (
        <div className="mb-4">
          <button
            onClick={() => setCreateStaffOpen((open) => !open)}
            className="min-h-11 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white"
          >
            {en ? 'Add seller' : 'Thêm nhân viên bán hàng'}
          </button>
        </div>
      )}

      {createStaffOpen && (
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            try {
              await services.staff.create({
                name: staffName,
                email: staffEmail,
                phone: staffPhone,
                department: en ? 'Sales' : 'Bán hàng',
              });
              setStaffName('');
              setStaffEmail('');
              setStaffPhone('');
              setCreateStaffOpen(false);
              setNotice(
                en
                  ? 'Seller account added to demo roster.'
                  : 'Đã thêm nhân viên vào danh sách demo.'
              );
              await load();
            } catch (cause) {
              setError(
                cause instanceof Error
                  ? cause.message
                  : en ? 'Could not create seller.' : 'Không thể tạo nhân viên.'
              );
            }
          }}
          className="mb-5 grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-3"
        >
          <label className="text-sm font-medium">
            {en ? 'Full name' : 'Họ tên'}
            <input
              required
              value={staffName}
              onChange={(event) => setStaffName(event.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>

          <label className="text-sm font-medium">
            Email
            <input
              required
              type="email"
              value={staffEmail}
              onChange={(event) => setStaffEmail(event.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>

          <label className="text-sm font-medium">
            {en ? 'Phone' : 'Số điện thoại'}
            <input
              required
              value={staffPhone}
              onChange={(event) => setStaffPhone(event.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>

          <div className="flex gap-2 sm:col-span-3">
            <button
              type="button"
              onClick={() => setCreateStaffOpen(false)}
              className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold dark:border-slate-700"
            >
              {en ? 'Cancel' : 'Hủy'}
            </button>
            <button className="min-h-11 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white">
              {en ? 'Create demo seller' : 'Tạo nhân viên demo'}
            </button>
          </div>
        </form>
      )}

      {/* Add Vehicle Modal / Form */}
      {createVinOpen && (
        <div className="mb-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold">
            {en ? 'Add a vehicle to stock' : 'Thêm xe vào kho'}
          </h2>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <label className="text-sm font-medium">
              VIN
              <input
                value={newVin}
                onChange={(event) => setNewVin(event.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 font-mono dark:border-slate-700 dark:bg-slate-950"
              />
            </label>

            <label className="text-sm font-medium">
              {en ? 'Model' : 'Mẫu xe'}
              <select
                value={newModelId}
                onChange={(event) => setNewModelId(event.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950"
              >
                {models.map((model) => (
                  <option key={model.id} value={model.id}>
                    {en ? model.nameEn || model.name : model.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm font-medium">
              {en ? 'Color' : 'Màu xe'}
              <input
                value={newColor}
                onChange={(event) => setNewColor(event.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-950"
              />
            </label>
          </div>

          <div className="mt-4 flex gap-2">
            <button
              onClick={() => setCreateVinOpen(false)}
              className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold dark:border-slate-700"
            >
              {en ? 'Cancel' : 'Hủy'}
            </button>

            <button
              disabled={!newVin.trim() || !newColor.trim() || !newModelId}
              onClick={async () => {
                const model = models.find((item) => item.id === newModelId);
                if (!model) return;

                try {
                  await services.inventory.create({
                    modelId: model.id,
                    modelName: model.name,
                    vinNumber: newVin.trim(),
                    color: newColor.trim(),
                    status: 'AVAILABLE',
                  });
                  setCreateVinOpen(false);
                  setNewVin('');
                  setNewColor('');
                  setNotice(
                    en ? 'Vehicle added to demo stock.' : 'Đã thêm xe vào tồn kho demo.'
                  );
                  await load();
                } catch (cause) {
                  setError(
                    cause instanceof Error
                      ? cause.message
                      : en ? 'Could not add this VIN.' : 'Không thể thêm VIN này.'
                  );
                }
              }}
              className="min-h-11 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white disabled:opacity-40"
            >
              {en ? 'Add to stock' : 'Thêm vào kho'}
            </button>
          </div>
        </div>
      )}

      {/* Vehicle Single Detail View */}
      {vehicleDetail && (
        <div className={`${PANEL_STYLE} mb-5 p-5`}>
          <h2 className="text-xl font-bold">
            {detailVehicle?.modelName ?? (en ? 'Vehicle details' : 'Chi tiết xe')}
          </h2>

          {detailVehicle ? (
            <>
              <p className="mt-2 font-mono text-sm text-slate-500">
                {detailVehicle.vinNumber}
              </p>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                {formatVehicleColor(detailVehicle.color, language)} ·{' '}
                {getStatusName(detailVehicle.status, en)}
                {detailVehicle.heldByUser ? ` · ${detailVehicle.heldByUser}` : ''}
              </p>

              {detailVehicle.heldExpiresAt && (
                <p className="mt-1 text-sm text-slate-500">
                  {en ? 'Hold expires' : 'Hết hạn giữ xe'}:{' '}
                  {formatDateTime(detailVehicle.heldExpiresAt, language)}
                </p>
              )}

              {detailVehicle.status === 'AVAILABLE' && role === 'SALE' && (
                <button
                  onClick={() => setSelected(detailVehicle)}
                  className="mt-4 min-h-11 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white"
                >
                  {en ? 'Hold vehicle' : 'Giữ xe'}
                </button>
              )}
            </>
          ) : (
            <p className="mt-2 text-sm text-slate-500">
              {en
                ? 'This VIN does not exist in demo stock.'
                : 'VIN này không tồn tại trong kho demo.'}
            </p>
          )}
        </div>
      )}

      {/* Sub Views */}
      {page.includes('settings') && config && (
        <SettingsPanel
          config={config}
          language={language}
          onSave={async (patch) => {
            try {
              setError('');
              const updated = await services.settings.update(patch);
              setConfig(updated);
              setNotice(
                en
                  ? 'Settings saved for future holds and orders.'
                  : 'Đã lưu cấu hình cho lượt giữ xe và đơn hàng tiếp theo.'
              );
            } catch (cause) {
              setError(cause instanceof Error ? cause.message : (en ? 'Could not save settings.' : 'Không thể lưu cấu hình.'));
            }
          }}
        />
      )}

      {isCrmWorkflow && params.customerId && (
        <CustomerHistory
          rows={rows}
          customerId={params.customerId}
          language={language}
        />
      )}

      {/* Row List / Empty / Skeleton State */}
      {loading && rows.length === 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className={`${PANEL_STYLE} h-28 animate-pulse bg-slate-100 dark:bg-slate-800`}
            />
          ))}
        </div>
      ) : rows.length ? (
        page.includes('inventory') || isCrmWorkflow ? (
          <div className={`${PANEL_STYLE} divide-y divide-slate-100 overflow-hidden dark:divide-slate-800`} aria-busy={loading}>
            {rows.map(renderRow)}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {rows.map(renderRow)}
          </div>
        )
      ) : page.includes('settings') ? null : (
        <div className={`${PANEL_STYLE} px-5 py-14 text-center`}>
          <Package className="mx-auto size-8 text-slate-400" />
          <h2 className="mt-3 font-semibold">
            {en ? 'Nothing to show yet' : 'Chưa có dữ liệu để hiển thị'}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {en
              ? 'Try changing the filters or check back later.'
              : 'Thử đổi bộ lọc hoặc quay lại sau.'}
          </p>
        </div>
      )}

      {page.includes('inventory') && inventoryTotal > 20 && <nav aria-label={en ? 'Inventory pages' : 'Trang tồn kho'} className="mt-4 flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"><span className="text-sm text-slate-500">{en ? `${inventoryTotal} vehicles` : `${inventoryTotal} xe`}</span><div className="flex gap-2"><button type="button" disabled={inventoryPage <= 1 || loading} onClick={() => setInventoryPage((value) => value - 1)} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-40">{en ? 'Previous' : 'Trước'}</button><span className="self-center text-sm">{inventoryPage} / {Math.ceil(inventoryTotal / 20)}</span><button type="button" disabled={inventoryPage >= Math.ceil(inventoryTotal / 20) || loading} onClick={() => setInventoryPage((value) => value + 1)} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-40">{en ? 'Next' : 'Sau'}</button></div></nav>}

      {/* Modal: Hold Vehicle */}
      {selected && (
        <div
          className="fixed inset-0 z-[70] grid place-items-end bg-slate-950/50 p-0 sm:place-items-center sm:p-4"
          role="presentation"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="hold-title"
            className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-xl dark:bg-slate-900 sm:rounded-2xl"
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-slate-200 sm:hidden" />
            <h2 id="hold-title" className="text-xl font-bold">
              {en ? 'Hold this vehicle' : 'Giữ xe này'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {selected.vinNumber} · {en ? '4 hours' : '4 giờ'}
            </p>

            <label className="mt-5 block text-sm font-medium">
              {en ? 'Customer name' : 'Tên khách hàng'}
              <input
                autoFocus
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-950"
              />
            </label>

            <label className="mt-3 block text-sm font-medium">
              {en ? 'Phone number' : 'Số điện thoại'}
              <input
                inputMode="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-950"
              />
            </label>

            <div className="mt-5 flex gap-2">
              <button
                onClick={() => setSelected(null)}
                className="min-h-11 flex-1 rounded-xl border border-slate-200 text-sm font-semibold dark:border-slate-700"
              >
                {en ? 'Cancel' : 'Hủy'}
              </button>
              <button
                disabled={
                  !customerName.trim() || customerPhone.replace(/\D/g, '').length < 9
                }
                onClick={() => void holdVehicle()}
                className="min-h-11 flex-1 rounded-xl bg-blue-700 text-sm font-semibold text-white disabled:opacity-40"
              >
                {en ? 'Confirm hold' : 'Xác nhận giữ xe'}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Modal: CRM Follow-up Outcome */}
      {outcomeTask && (
        <div className="fixed inset-0 z-[70] grid place-items-end bg-slate-950/50 p-0 sm:place-items-center sm:p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="outcome-title"
            className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-xl dark:bg-slate-900 sm:rounded-2xl"
          >
            <h2 id="outcome-title" className="text-xl font-bold">
              {en ? 'Record follow-up' : 'Ghi nhận chăm sóc'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">{outcomeTask.description}</p>

            <label className="mt-4 block text-sm font-medium">
              {en ? 'Outcome' : 'Kết quả'}
              <select
                value={outcome}
                onChange={(event) =>
                  setOutcome(event.target.value as FollowUpOutcome)
                }
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950"
              >
                {(
                  [
                    'CONTACTED',
                    'CALL_BACK',
                    'NO_ANSWER',
                    'INVALID_PHONE',
                    'LOST_CUSTOMER',
                  ] as const
                ).map((value) => (
                  <option key={value} value={value}>
                    {
                      {
                        CONTACTED: en ? 'Reached customer' : 'Đã liên hệ',
                        CALL_BACK: en ? 'Customer asked to call back' : 'Khách hẹn gọi lại',
                        NO_ANSWER: en ? 'No answer' : 'Không nghe máy',
                        INVALID_PHONE: en ? 'Invalid phone' : 'Số không hợp lệ',
                        LOST_CUSTOMER: en
                          ? 'Customer no longer interested'
                          : 'Khách không còn nhu cầu',
                      }[value]
                    }
                  </option>
                ))}
              </select>
            </label>

            {['CALL_BACK', 'NO_ANSWER'].includes(outcome) && (
              <label className="mt-3 block text-sm font-medium">
                {en ? 'Next follow-up' : 'Lịch gọi lại'}
                <input
                  type="datetime-local"
                  value={callbackDate}
                  onChange={(event) => setCallbackDate(event.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
            )}

            <label className="mt-3 block text-sm font-medium">
              {en ? 'Private transaction note' : 'Ghi chú nghiệp vụ'}
              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                className="mt-1 min-h-20 w-full rounded-xl border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-950"
              />
            </label>

            <div className="mt-4 flex gap-2">
              <button
                onClick={() => setOutcomeTask(null)}
                className="min-h-11 flex-1 rounded-xl border border-slate-200 text-sm font-semibold dark:border-slate-700"
              >
                {en ? 'Cancel' : 'Hủy'}
              </button>
              <button
                onClick={async () => {
                  try {
                    await services.crm.tasks.recordOutcome(
                      outcomeTask.id,
                      outcome,
                      note,
                      callbackDate ? new Date(callbackDate).toISOString() : undefined
                    );
                    setOutcomeTask(null);
                    setNotice(
                      en ? 'Follow-up outcome saved.' : 'Đã lưu kết quả chăm sóc.'
                    );
                    await load();
                  } catch (cause) {
                    setError(cause instanceof Error ? cause.message : '');
                  }
                }}
                className="min-h-11 flex-1 rounded-xl bg-blue-700 text-sm font-semibold text-white"
              >
                {en ? 'Save outcome' : 'Lưu kết quả'}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Modal: Dynamic Generic Action Form */}
      {actionForm && (
        <div className="fixed inset-0 z-[85] grid place-items-end bg-slate-950/55 p-0 sm:place-items-center sm:p-4">
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="staff-action-title"
            onSubmit={(event) => void submitActionForm(event)}
            className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl dark:bg-slate-900 sm:rounded-2xl"
          >
            <h2 id="staff-action-title" className="text-xl font-bold">
              {actionForm.title}
            </h2>

            {actionForm.description && (
              <p className="mt-1 text-sm text-slate-500">
                {actionForm.description}
              </p>
            )}

            {actionError && (
              <p
                role="alert"
                className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200"
              >
                {actionError}
              </p>
            )}

            <div className="mt-4 space-y-3">
              {actionForm.fields.map((field) => (
                <label
                  key={field.key}
                  className={`block text-sm font-medium ${
                    field.type === 'confirm' ? 'flex items-start gap-2' : ''
                  }`}
                >
                  {field.type === 'confirm' ? (
                    <input
                      required
                      type="checkbox"
                      checked={actionValues[field.key] === 'yes'}
                      onChange={(event) =>
                        setActionValues((values) => ({
                          ...values,
                          [field.key]: event.target.checked ? 'yes' : '',
                        }))
                      }
                      className="mt-0.5 size-4 accent-blue-700"
                    />
                  ) : (
                    field.label
                  )}

                  {field.type === 'textarea' ? (
                    <textarea
                      required={field.required}
                      value={actionValues[field.key] ?? ''}
                      onChange={(event) =>
                        setActionValues((values) => ({
                          ...values,
                          [field.key]: event.target.value,
                        }))
                      }
                      className="mt-1 min-h-24 w-full rounded-xl border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-950"
                    />
                  ) : field.type === 'select' ? (
                    <select
                      required={field.required}
                      value={actionValues[field.key] ?? ''}
                      onChange={(event) =>
                        setActionValues((values) => ({
                          ...values,
                          [field.key]: event.target.value,
                        }))
                      }
                      className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950"
                    >
                      <option value="">{en ? 'Choose one' : 'Chọn một mục'}</option>
                      {field.options?.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  ) : field.type && field.type !== 'confirm' ? (
                    <input
                      required={field.required}
                      type={field.type}
                      value={actionValues[field.key] ?? ''}
                      onChange={(event) =>
                        setActionValues((values) => ({
                          ...values,
                          [field.key]: event.target.value,
                        }))
                      }
                      className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-950"
                    />
                  ) : field.type === 'confirm' ? (
                    <span>{field.label}</span>
                  ) : null}
                </label>
              ))}
            </div>

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                disabled={actionSaving}
                onClick={() => setActionForm(null)}
                className="min-h-11 flex-1 rounded-xl border border-slate-200 text-sm font-semibold dark:border-slate-700"
              >
                {en ? 'Cancel' : 'Hủy'}
              </button>
              <button
                disabled={actionSaving}
                className={`min-h-11 flex-1 rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-50 ${
                  actionForm.danger ? 'bg-rose-700' : 'bg-blue-700'
                }`}
              >
                {actionSaving
                  ? en ? 'Saving…' : 'Đang lưu…'
                  : actionForm.submitLabel}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Edit Product */}
      {productEditor && (
        <ProductEditorDialog
          model={productEditor}
          language={language}
          onClose={() => setProductEditor(null)}
          onUpload={(files) => services.products.uploadImages(productEditor.id, files)}
          onSave={async (patch) => {
            try {
              await services.products.update(productEditor.id, patch);
              setProductEditor(null);
              setNotice(
                en
                  ? 'Product updated. Existing orders keep their original snapshots.'
                  : 'Đã cập nhật sản phẩm. Đơn hiện tại vẫn giữ dữ liệu giá ban đầu.'
              );
              await load();
            } catch (cause) {
              setError(
                cause instanceof Error
                  ? cause.message
                  : en ? 'Could not update this product.' : 'Không thể cập nhật sản phẩm.'
              );
            }
          }}
        />
      )}

      {/* Modal: Request Exception */}
      {approvalOpen && (
        <div className="fixed inset-0 z-[80] grid place-items-end bg-slate-950/55 p-0 sm:place-items-center sm:p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="approval-title"
            className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-xl dark:bg-slate-900 sm:rounded-2xl"
          >
            <h2 id="approval-title" className="text-xl font-bold">
              {en ? 'Request an exception' : 'Yêu cầu ngoại lệ'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {en
                ? 'Requests expire after ten minutes in this demo.'
                : 'Yêu cầu demo hết hạn sau 10 phút.'}
            </p>

            <label className="mt-4 block text-sm font-medium">
              {en ? 'Request type' : 'Loại yêu cầu'}
              <select
                value={approvalType}
                onChange={(event) =>
                  setApprovalType(
                    event.target.value as 'DISCOUNT' | 'HOLD_EXTENSION'
                  )
                }
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="DISCOUNT">
                  {en ? 'Discount amount' : 'Mức giảm giá'}
                </option>
                <option value="HOLD_EXTENSION">
                  {en ? 'Hold extension (hours)' : 'Gia hạn giữ xe (giờ)'}
                </option>
              </select>
            </label>

            <label className="mt-3 block text-sm font-medium">
              {approvalType === 'DISCOUNT'
                ? en ? 'Requested amount (VND)' : 'Mức đề nghị (VND)'
                : en ? 'Additional hours requested' : 'Số giờ gia hạn'}
              <input
                min="1"
                step="1"
                type="number"
                value={approvalAmount}
                onChange={(event) => setApprovalAmount(event.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-950"
              />
            </label>

            <label className="mt-3 block text-sm font-medium">
              {en ? 'Business reason' : 'Lý do nghiệp vụ'}
              <textarea
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className="mt-1 min-h-20 w-full rounded-xl border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-950"
              />
            </label>

            {approvalType === 'HOLD_EXTENSION' && (
              <label className="mt-3 block text-sm font-medium">
                {en ? 'Vehicle hold' : 'Lượt giữ xe'}
                <select value={approvalVehicleId} onChange={(event) => setApprovalVehicleId(event.target.value)} className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950">
                  <option value="">{en ? 'Choose a vehicle' : 'Chọn xe cần gia hạn'}</option>
                  {rows.filter((row): row is InventoryHold => 'vehicleId' in row && 'expiresAt' in row && row.status === 'ACTIVE').map((hold) => <option key={hold.vehicleId} value={hold.vehicleId}>{hold.customerName} · {hold.vehicleId}</option>)}
                </select>
              </label>
            )}

            <div className="mt-4 flex gap-2">
              <button
                onClick={() => setApprovalOpen(false)}
                className="min-h-11 flex-1 rounded-xl border border-slate-200 text-sm font-semibold dark:border-slate-700"
              >
                {en ? 'Cancel' : 'Hủy'}
              </button>
              <button
                disabled={!reason.trim() || Number(approvalAmount) <= 0}
                onClick={async () => {
                  try {
                    await services.approvals.create({
                      type: approvalType,
                      requestedValue: Number(approvalAmount),
                      reason: reason.trim(),
                      vehicleId: approvalType === 'HOLD_EXTENSION' ? approvalVehicleId : undefined,
                    });
                    setApprovalOpen(false);
                    setNotice(
                      en ? 'Request sent to Admin.' : 'Đã gửi yêu cầu đến Admin.'
                    );
                    await load();
                  } catch (cause) {
                    setError(
                      cause instanceof Error
                        ? cause.message
                        : en ? 'Could not send request.' : 'Không thể gửi yêu cầu.'
                    );
                  }
                }}
                className="min-h-11 flex-1 rounded-xl bg-blue-700 text-sm font-semibold text-white disabled:opacity-40"
              >
                {en ? 'Submit request' : 'Gửi yêu cầu'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className={`${PANEL_STYLE} p-4`}>
    <p className="text-xs font-semibold text-slate-500">{label}</p>
    <p className="mt-2 text-xl font-bold tracking-tight">{value}</p>
  </div>
);

const OrderProgress = ({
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
                  ? 'bg-blue-50 font-semibold text-blue-800 dark:bg-blue-950 dark:text-blue-200'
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

const SettingsPanel = ({
  config,
  language,
  onSave,
}: {
  config: SystemConfig;
  language: 'vi' | 'en';
  onSave: (patch: Partial<SystemConfig>) => Promise<void>;
}) => {
  const [values, setValues] = useState(config);
  const [saving, setSaving] = useState(false);
  const en = language === 'en';

  useEffect(() => {
    setValues(config);
  }, [config]);

  const fields: Array<[keyof SystemConfig, string, string]> = [
    [
      'avgGasPricePerLiter',
      en ? 'Average fuel price (VND/L)' : 'Giá xăng tham khảo (VND/L)',
      'number',
    ],
    [
      'minDepositAmount',
      en ? 'Minimum deposit (VND)' : 'Tiền cọc tối thiểu (VND)',
      'number',
    ],
    [
      'reservationHoldHours',
      en ? 'Vehicle hold duration (hours)' : 'Thời lượng giữ xe (giờ)',
      'number',
    ],
  ];

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        setSaving(true);
        try {
          await onSave(values);
        } finally {
          setSaving(false);
        }
      }}
      className="mb-5 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2"
    >
      <div className="sm:col-span-2">
        <h2 className="text-lg font-bold">
          {en ? 'Prototype business settings' : 'Cấu hình nghiệp vụ prototype'}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {en
            ? 'Changes are saved to Supabase and apply to future quotes and holds. Existing orders keep their saved details.'
            : 'Thay đổi được lưu trên Supabase và áp dụng cho báo giá, lượt giữ xe mới. Đơn hiện có giữ nguyên thông tin đã lưu.'}
        </p>
      </div>

      {fields.map(([key, label]) => (
        <label key={key} className="text-sm font-medium">
          {label}
          <input
            min="0"
            step="1"
            type="number"
            value={values[key]}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                [key]: Number(event.target.value),
              }))
            }
            className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950"
          />
        </label>
      ))}

      <div className="sm:col-span-2">
        <button
          disabled={saving || JSON.stringify(values) === JSON.stringify(config)}
          className="min-h-11 rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white disabled:opacity-40"
        >
          {saving
            ? en ? 'Saving…' : 'Đang lưu…'
            : en ? 'Save settings' : 'Lưu cấu hình'}
        </button>
      </div>
    </form>
  );
};

const CustomerHistory = ({
  rows,
  customerId,
  language,
}: {
  rows: Row[];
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
      <p className="text-xs font-bold uppercase tracking-[.14em] text-blue-700">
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

const ProductEditorDialog = ({
  model,
  language,
  onClose,
  onSave,
  onUpload,
}: {
  model: MotorbikeModel;
  language: 'vi' | 'en';
  onClose: () => void;
  onSave: (patch: ProductPatch) => Promise<void>;
  onUpload: (files: File[]) => Promise<ProductImageUploadResult>;
}) => {
  const en = language === 'en';
  const [name, setName] = useState(model.name);
  const [nameEn, setNameEn] = useState(model.nameEn ?? '');
  const [description, setDescription] = useState(model.description);
  const [descriptionEn, setDescriptionEn] = useState(model.descriptionEn ?? '');
  const [price, setPrice] = useState(String(model.basePrice));
  const [specText, setSpecText] = useState(JSON.stringify(model.specs, null, 2));
  const [isActive, setIsActive] = useState(model.isActive);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [gallery, setGallery] = useState(() => model.images?.length ? model.images : model.image ? [model.image] : []);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [imageError, setImageError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => () => previewUrls.forEach((url) => URL.revokeObjectURL(url)), [previewUrls]);

  const updateSelectedFiles = (input: HTMLInputElement) => {
    const files = Array.from(input.files ?? []);
    setImageError('');
    if (files.length > 8) {
      setSelectedFiles([]);
      setPreviewUrls([]);
      setImageError(en ? 'Select no more than 8 images at a time.' : 'Mỗi lần chỉ chọn tối đa 8 ảnh.');
      input.value = '';
      return;
    }
    if (files.some((file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))) {
      setSelectedFiles([]);
      setPreviewUrls([]);
      setImageError(en ? 'Choose JPEG, PNG, or WebP images.' : 'Chỉ chọn ảnh JPEG, PNG hoặc WebP.');
      input.value = '';
      return;
    }
    if (files.some((file) => file.size > 10 * 1024 * 1024)) {
      setSelectedFiles([]);
      setPreviewUrls([]);
      setImageError(en ? 'Each image must be 10 MB or smaller.' : 'Mỗi ảnh phải có dung lượng tối đa 10 MB.');
      input.value = '';
      return;
    }
    setSelectedFiles(files);
    setPreviewUrls(files.map((file) => URL.createObjectURL(file)));
  };

  const uploadSelectedImages = async () => {
    setImageError('');
    if (!selectedFiles.length) {
      setImageError(en ? 'Select at least one image to upload.' : 'Hãy chọn ít nhất một ảnh để tải lên.');
      return;
    }
    setUploading(true);
    try {
      const result = await onUpload(selectedFiles);
      const uploadedImages = [...result.images]
        .sort((left, right) => left.sortOrder - right.sortOrder)
        .map((image) => image.url);
      setGallery((current) => [...current, ...uploadedImages]);
      setSelectedFiles([]);
      setPreviewUrls([]);
      if (fileInput.current) fileInput.current.value = '';
    } catch (cause) {
      const message = cause instanceof Error
        ? cause.message
        : cause && typeof cause === 'object' && 'message' in cause
          ? String(cause.message)
          : en ? 'Could not upload these images.' : 'Không thể tải ảnh lên.';
      setImageError(message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] grid place-items-end bg-slate-950/55 p-0 sm:place-items-center sm:p-4">
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-editor-title"
        onSubmit={async (event) => {
          event.preventDefault();
          setError('');

          let specs: MotorbikeModel['specs'];
          try {
            specs = JSON.parse(specText) as MotorbikeModel['specs'];
          } catch {
            setError(
              en
                ? 'Specifications must be valid JSON.'
                : 'Thông số xe phải là JSON hợp lệ.'
            );
            return;
          }

          if (!name.trim() || !Number.isFinite(Number(price)) || Number(price) <= 0) {
            setError(
              en
                ? 'Enter a product name and a valid positive price.'
                : 'Nhập tên sản phẩm và giá hợp lệ lớn hơn 0.'
            );
            return;
          }

          setSaving(true);
          try {
            await onSave({
              name: name.trim(),
              nameEn: nameEn.trim(),
              description: description.trim(),
              descriptionEn: descriptionEn.trim(),
              basePrice: Number(price),
              specs,
              isActive,
            });
          } finally {
            setSaving(false);
          }
        }}
        className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl dark:bg-slate-900 sm:rounded-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="product-editor-title" className="text-xl font-bold">
              {en ? 'Edit product listing' : 'Chỉnh sửa thông tin sản phẩm'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {en
                ? 'Price changes affect future orders only.'
                : 'Giá mới chỉ áp dụng cho đơn trong tương lai.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            aria-label={en ? 'Close editor' : 'Đóng trình sửa'}
            className="grid size-10 place-items-center rounded-xl hover:bg-slate-100 disabled:opacity-50 dark:hover:bg-slate-800"
          >
            ×
          </button>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200"
          >
            {error}
          </p>
        )}

        <section className="mt-5" aria-labelledby="product-gallery-title">
          <h3 id="product-gallery-title" className="text-sm font-semibold">
            {en ? 'Product gallery' : 'Thư viện ảnh sản phẩm'}
          </h3>
          {gallery.length ? (
            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {gallery.map((url, index) => (
                <img
                  key={`${url}-${index}`}
                  src={url}
                  alt={en ? `Product image ${index + 1}` : `Ảnh sản phẩm ${index + 1}`}
                  className="aspect-square w-full rounded-xl border border-slate-200 object-cover dark:border-slate-700"
                />
              ))}
            </div>
          ) : (
            <p className="mt-2 text-sm text-slate-500">
              {en ? 'No gallery images yet.' : 'Chưa có ảnh thư viện.'}
            </p>
          )}

          <label className="mt-4 block text-sm font-medium">
            {en ? 'Add gallery images' : 'Thêm ảnh vào thư viện'}
            <input
              ref={fileInput}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => updateSelectedFiles(event.currentTarget)}
              className="mt-1 block w-full rounded-xl border border-slate-200 p-2 text-sm dark:border-slate-700"
            />
          </label>
          <p className="mt-1 text-xs text-slate-500">
            {en ? 'JPEG, PNG, or WebP · up to 8 images per upload · 10 MB each' : 'JPEG, PNG hoặc WebP · tối đa 8 ảnh mỗi lần · 10 MB mỗi ảnh'}
          </p>
          {previewUrls.length > 0 && (
            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {previewUrls.map((url, index) => (
                <img
                  key={url}
                  src={url}
                  alt={en ? `Upload preview ${index + 1}` : `Xem trước ảnh tải lên ${index + 1}`}
                  className="aspect-square w-full rounded-xl border border-blue-300 object-cover dark:border-blue-700"
                />
              ))}
            </div>
          )}
          {imageError && (
            <p role="alert" className="mt-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200">
              {imageError}
            </p>
          )}
          <button
            type="button"
            onClick={() => void uploadSelectedImages()}
            disabled={uploading}
            className="mt-3 min-h-10 rounded-xl border border-blue-700 px-4 text-sm font-semibold text-blue-700 disabled:opacity-50 dark:text-blue-300"
          >
            {uploading
              ? en ? 'Uploading…' : 'Đang tải ảnh…'
              : en
                ? `Upload images${selectedFiles.length ? ` (${selectedFiles.length})` : ''}`
                : `Tải ảnh lên${selectedFiles.length ? ` (${selectedFiles.length})` : ''}`}
          </button>
        </section>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field
            label={en ? 'Vietnamese product name' : 'Tên sản phẩm tiếng Việt'}
            value={name}
            onChange={setName}
          />
          <Field
            label={en ? 'English product name' : 'Tên sản phẩm tiếng Anh'}
            value={nameEn}
            onChange={setNameEn}
          />
          <Field
            label={en ? 'Listed price (VND)' : 'Giá niêm yết (VND)'}
            type="number"
            value={price}
            onChange={setPrice}
          />

          <label className="flex min-h-11 items-center gap-2 self-end text-sm font-medium">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
              className="size-4 accent-blue-700"
            />
            {en ? 'Visible in catalog' : 'Hiển thị trong danh mục'}
          </label>

          <label className="text-sm font-medium">
            {en ? 'Vietnamese description' : 'Mô tả tiếng Việt'}
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="mt-1 min-h-24 w-full rounded-xl border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>

          <label className="text-sm font-medium">
            {en ? 'English description' : 'Mô tả tiếng Anh'}
            <textarea
              value={descriptionEn}
              onChange={(event) => setDescriptionEn(event.target.value)}
              className="mt-1 min-h-24 w-full rounded-xl border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>

          <label className="text-sm font-medium sm:col-span-2">
            {en ? 'Public specifications (JSON)' : 'Thông số công khai (JSON)'}
            <span className="mt-1 block text-xs font-normal text-slate-500">
              {en ? 'Optional fit data belongs under specs.ergonomics. Enter sourced measurements only; required keys are seatReferenceHeightMm, frontSeatWidthMm, handlebarOffsetXMm/YMm, footrestOffsetXMm/YMm, measurementSourceType, measurementSourceUrl, measurementSourceName, measurementCheckedAt, and measurementMethod.' : 'Dữ liệu vừa vặn là tùy chọn, đặt trong specs.ergonomics. Chỉ nhập số đo có nguồn; cần các khóa seatReferenceHeightMm, frontSeatWidthMm, handlebarOffsetXMm/YMm, footrestOffsetXMm/YMm, measurementSourceType, measurementSourceUrl, measurementSourceName, measurementCheckedAt và measurementMethod.'}
            </span>
            <textarea
              value={specText}
              onChange={(event) => setSpecText(event.target.value)}
              spellCheck={false}
              className="mt-1 min-h-40 w-full rounded-xl border border-slate-200 p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold dark:border-slate-700"
          >
            {en ? 'Cancel' : 'Hủy'}
          </button>
          <button
            disabled={saving || uploading}
            className="min-h-11 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving
              ? en ? 'Saving…' : 'Đang lưu…'
              : en ? 'Save product' : 'Lưu sản phẩm'}
          </button>
        </div>
      </form>
    </div>
  );
};

const Field = ({
  label,
  value,
  onChange,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) => (
  <label className="text-sm font-medium">
    {label}
    <input
      type={type}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-950"
    />
  </label>
);
