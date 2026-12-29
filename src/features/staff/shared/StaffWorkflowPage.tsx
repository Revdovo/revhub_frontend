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
import { ImageWithFallback } from '../../../components/ui/ImageWithFallback';
import { useStaffServices } from '../../../services/staff/useStaffServices';
import {
  formatDateTime,
  formatOrderStatus,
  formatVnd,
  formatVehicleColor,
} from '../../../utils/formatters';
import { TRANSLATIONS } from '../../../utils/translations';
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
import {
  PANEL_STYLE,
  getActivityLabel,
  getStaffFailureText,
  getStatusName,
  type StaffActionField,
  type StaffActionForm,
  type StaffRow as Row,
} from './staffLabels';
import { OrderProgress, Stat } from './components/OrderProgress';
import { CustomerHistory } from './components/CustomerHistory';
import { SettingsPanel } from '../admin/components/SettingsPanel';
import { ProductEditorDialog } from '../admin/components/ProductEditorDialog';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';

const VIN_REGEX = /^[A-HJ-NPR-Z0-9]{17}$/;

export const StaffWorkflowPage = ({ page: pageOverride }: { page?: string }) => {
  const { language, role, currentUser, models, systemConfig } = useApp();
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
  const [confirmReleaseHoldId, setConfirmReleaseHoldId] = useState<string | null>(null);
  const [confirmBalanceOrder, setConfirmBalanceOrder] = useState<OrderBooking | null>(null);
  const [confirmCompleteOrder, setConfirmCompleteOrder] = useState<OrderBooking | null>(null);
  const [advancingOrderId, setAdvancingOrderId] = useState('');
  const [outcomeBusy, setOutcomeBusy] = useState(false);
  const [approvalBusy, setApprovalBusy] = useState(false);
  const [creatingStaff, setCreatingStaff] = useState(false);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // CRM Follow-up State
  const [outcomeTask, setOutcomeTask] = useState<FollowUpTask | null>(null);
  const [outcome, setOutcome] = useState<FollowUpOutcome>('CONTACTED');
  const [callbackDate, setCallbackDate] = useState('');
  const [note, setNote] = useState('');
  const [outcomeError, setOutcomeError] = useState('');

  // Exception / Approvals State
  const [reason, setReason] = useState('');
  const [approvalOpen, setApprovalOpen] = useState(false);
  const [approvalType, setApprovalType] = useState<'DISCOUNT' | 'HOLD_EXTENSION'>('HOLD_EXTENSION');
  const [approvalVehicleId, setApprovalVehicleId] = useState('');
  const [approvalAmount, setApprovalAmount] = useState('');
  const [approvalError, setApprovalError] = useState('');

  // Admin Config & Entities
  const [config, setConfig] = useState<SystemConfig | null>(null);
  const [adminProducts, setAdminProducts] = useState<MotorbikeModel[]>([]);
  const [createVinOpen, setCreateVinOpen] = useState(false);
  const [newVin, setNewVin] = useState('');
  const [newColor, setNewColor] = useState('');
  const [newModelId, setNewModelId] = useState('');
  const [newVariantId, setNewVariantId] = useState('');
  const [createVinError, setCreateVinError] = useState('');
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
    if (role !== 'ADMIN' || !page.includes('inventory')) return;
    let active = true;
    void services.products.list().then((items) => {
      if (active) setAdminProducts(items);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [services, role, page]);

  useEffect(() => {
    if (role !== 'ADMIN' || !isCrmWorkflow) return;
    let active = true;
    void services.staff.list().then((staff) => {
      if (active) setSellerAccounts(staff.filter((item) => item.account.role === 'SALE' && item.status === 'ACTIVE'));
    }).catch(() => undefined);
    return () => { active = false; };
  }, [services, role, page, isCrmWorkflow]);

  const vehicleDetail = page.includes('inventory') && params.vinId;
  const [fetchedVehicle, setFetchedVehicle] = useState<IndividualVehicle | null>(null);
  const rowVehicle = vehicleDetail
    ? rows.find(
        (item): item is IndividualVehicle =>
          'vinNumber' in item && (item.id === params.vinId || item.vinNumber === params.vinId)
      )
    : null;
  useEffect(() => {
    setFetchedVehicle(null);
    if (!vehicleDetail || !params.vinId || rowVehicle) return;
    let active = true;
    void services.inventory.byVin(params.vinId).then((found) => {
      if (active && found) setFetchedVehicle(found);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [services, vehicleDetail, params.vinId, rowVehicle]);
  const detailVehicle = rowVehicle ?? fetchedVehicle;

  const holdVehicle = async () => {
    if (!selected) return;
    try {
      await services.holds.create({
        vehicleId: selected.id,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
      });
      setNotice(en ? 'Vehicle held successfully.' : 'Đã giữ xe thành công.');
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
    setConfirmBusy(true);
    setError('');
    try {
      await services.holds.release(holdId);
      setNotice(en ? 'Hold released.' : 'Đã nhả giữ xe.');
      setConfirmReleaseHoldId(null);
      await load();
    } catch (cause) {
      setConfirmReleaseHoldId(null);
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
    } finally {
      setConfirmBusy(false);
    }
  };

  const executeBalancePayment = async (item: OrderBooking) => {
    setConfirmBusy(true);
    setError('');
    try {
      const keyName = `revhub.dealer-payment.${item.id}`;
      let key = sessionStorage.getItem(keyName);
      if (!key) { key = crypto.randomUUID(); sessionStorage.setItem(keyName, key); }
      await services.orders.recordBalancePayment(item.id, key);
      sessionStorage.removeItem(keyName);
      setConfirmBalanceOrder(null);
      setNotice(en ? 'Dealer balance recorded; order moved to paperwork.' : 'Đã ghi nhận thanh toán tại đại lý; đơn chuyển sang làm giấy tờ.');
      await load();
    } catch (cause) {
      setConfirmBalanceOrder(null);
      setError(getStaffFailureText(cause, en, en ? 'Could not record payment.' : 'Chưa ghi nhận được khoản thanh toán.'));
    } finally {
      setConfirmBusy(false);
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

            <div className="flex flex-wrap gap-2">
              {item.status === 'AVAILABLE' && role === 'SALE' && (
                <button
                  onClick={() => setSelected(item)}
                  className="min-h-10 rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white"
                >
                  {en ? 'Hold vehicle' : 'Giữ xe'}
                </button>
              )}
              {role === 'ADMIN' && item.status === 'AVAILABLE' && (
                <button
                  onClick={() =>
                    openActionForm({
                      title: en ? 'Edit vehicle VIN' : 'Cập nhật số VIN',
                      description: `${item.modelName} · ${formatVehicleColor(item.color, language)}`,
                      fields: [
                        {
                          key: 'vinNumber',
                          label: en ? 'VIN (17 characters)' : 'Số khung VIN (17 ký tự)',
                          type: 'text',
                          value: item.vinNumber,
                          required: true,
                          maxLength: 17,
                          helper: en ? '17 uppercase alphanumeric characters (excluding I, O, Q).' : '17 ký tự chữ/số in hoa (không dùng I, O, Q).',
                        },
                      ],
                      submitLabel: en ? 'Save VIN' : 'Lưu VIN',
                      onSubmit: async (values) => {
                        const cleanVin = values.vinNumber.trim().toUpperCase();
                        if (!VIN_REGEX.test(cleanVin)) {
                          throw new Error(en ? 'VIN must be 17 alphanumeric characters (excluding I, O, Q).' : 'Số VIN phải gồm 17 ký tự hợp lệ (không chứa I, O, Q).');
                        }
                        await services.inventory.update(item.id, { vinNumber: cleanVin });
                        setNotice(en ? 'Vehicle VIN updated.' : 'Đã cập nhật số VIN.');
                        await load();
                      },
                    })
                  }
                  className="min-h-10 rounded-lg border border-slate-200 px-3 text-xs font-semibold dark:border-slate-700"
                >
                  {en ? 'Edit VIN' : 'Sửa VIN'}
                </button>
              )}
              {role === 'ADMIN' && item.status === 'AVAILABLE' && (
                <button
                  onClick={() =>
                    openActionForm({
                      title: en ? 'Remove vehicle from stock' : 'Gỡ xe khỏi tồn kho',
                      description: en
                        ? `VIN ${item.vinNumber}. Vehicles tied to active holds or orders cannot be removed.`
                        : `VIN ${item.vinNumber}. Xe đang giữ hoặc có đơn mở sẽ không thể gỡ.`,
                      fields: [
                        {
                          key: 'confirm',
                          label: en
                            ? 'I understand this removes the vehicle from active showroom stock.'
                            : 'Tôi hiểu thao tác này sẽ gỡ xe khỏi danh sách tồn kho.',
                          type: 'confirm',
                          required: true,
                        },
                      ],
                      submitLabel: en ? 'Remove vehicle' : 'Gỡ xe',
                      danger: true,
                      onSubmit: async () => {
                        await services.inventory.deactivate(item.id);
                        setNotice(en ? 'Vehicle removed from stock.' : 'Đã gỡ xe khỏi tồn kho.');
                        await load();
                      },
                    })
                  }
                  className="min-h-10 rounded-lg border border-rose-200 px-3 text-xs font-semibold text-rose-700 dark:border-rose-900 dark:text-rose-300"
                >
                  {en ? 'Remove' : 'Gỡ xe'}
                </button>
              )}
              <Link
                to={`/staff/${role === 'ADMIN' ? 'admin' : 'seller'}/inventory/${encodeURIComponent(item.vinNumber)}`}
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
      const balanceAmount = item.remainingBalance ?? Math.max(0, item.totalPrice - item.depositAmount);
      const balanceSettled = ['DOCS_PROCESSING', 'READY_FOR_HANDOVER', 'COMPLETED'].includes(item.status) || balanceAmount === 0;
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

          {item.status === 'CANCELLED' ? (
            <p className="mt-3 border-t border-slate-100 pt-3 text-sm text-slate-500 dark:border-slate-800">
              {item.refundRequest?.status === 'REFUNDED'
                ? (en ? 'Order cancelled · Deposit refunded' : 'Đơn đã hủy · Đã hoàn tiền cọc')
                : (en ? 'Order cancelled' : 'Đơn đã hủy')}
            </p>
          ) : (
            <>
              <p className="mt-3 border-t border-slate-100 pt-3 text-sm font-semibold dark:border-slate-800">
                {formatVnd(item.depositAmount, language)}{' '}
                <span className="font-normal text-slate-500">
                  {item.status === 'PENDING' ? (en ? 'deposit due' : 'cọc cần thanh toán') : (en ? 'deposit paid' : 'đã thanh toán cọc')}
                </span>
              </p>
              <p className="mt-2 text-sm">
                {balanceSettled ? (
                  <span className="font-medium text-emerald-700 dark:text-emerald-400">
                    {en ? 'Dealership balance settled' : 'Thanh toán phần còn lại: Đã thu đủ'}
                  </span>
                ) : (
                  <>
                    {en ? 'Balance due at dealership' : 'Còn phải trả tại đại lý'}: <strong>{formatVnd(balanceAmount, language)}</strong>
                  </>
                )}
              </p>
            </>
          )}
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
                disabled={item.status === 'PENDING' || item.status === 'DEPOSITED' || advancingOrderId === item.id}
                onClick={async () => {
                  const next: Record<OrderBooking['status'], OrderBooking['status'] | undefined> = {
                    PENDING: undefined,
                    DEPOSITED: undefined,
                    DOCS_PROCESSING: 'READY_FOR_HANDOVER',
                    READY_FOR_HANDOVER: 'COMPLETED',
                    COMPLETED: undefined,
                    CANCELLED: undefined,
                  };
                  const targetStatus = next[item.status];
                  if (!targetStatus) return;
                  if (targetStatus === 'COMPLETED') {
                    setConfirmCompleteOrder(item);
                    return;
                  }
                  setAdvancingOrderId(item.id);
                  try {
                    await services.orders.updateStatus(item.id, targetStatus);
                    setNotice(en ? 'Order status updated.' : 'Đã cập nhật trạng thái đơn.');
                    await load();
                  } catch (cause) {
                    setError(getStaffFailureText(cause, en, en ? 'Could not update order status.' : 'Không thể cập nhật trạng thái đơn.'));
                  } finally {
                    setAdvancingOrderId('');
                  }
                }}
                className="min-h-10 rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white disabled:opacity-40"
              >
                {advancingOrderId === item.id ? (en ? 'Updating…' : 'Đang cập nhật…') : (en ? 'Advance order' : 'Chuyển bước đơn hàng')}
              </button>

              {item.status === 'DEPOSITED' && !(item.refundRequest && ['PENDING', 'PROCESSING'].includes(item.refundRequest.status)) && (
                <button
                  onClick={() =>
                    openActionForm({
                      title: item.appointmentDate
                        ? (en ? 'Reschedule handover appointment' : 'Đổi lịch hẹn nhận xe')
                        : (en ? 'Schedule handover appointment' : 'Đặt lịch hẹn nhận xe'),
                      description: en
                        ? 'An active appointment is required before recording dealership balance payment.'
                        : 'Cần có lịch hẹn hợp lệ trước khi xác nhận thu phần còn lại tại đại lý.',
                      fields: [
                        {
                          key: 'startsAt',
                          label: en ? 'Appointment date & time' : 'Ngày giờ hẹn tại showroom',
                          type: 'datetime-local',
                          required: true,
                          value: item.appointmentDate ? new Date(Date.parse(item.appointmentDate) - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : '',
                        },
                      ],
                      submitLabel: en ? 'Save appointment' : 'Lưu lịch hẹn',
                      onSubmit: async (values) => {
                        const ms = Date.parse(values.startsAt);
                        if (Number.isNaN(ms) || ms <= Date.now()) {
                          throw new Error(en ? 'Choose a valid future date and time.' : 'Chọn ngày giờ hẹn hợp lệ ở tương lai.');
                        }
                        await services.orders.scheduleAppointment(item.id, new Date(ms).toISOString());
                        setNotice(en ? 'Appointment saved.' : 'Đã cập nhật lịch hẹn.');
                        await load();
                      },
                    })
                  }
                  className="min-h-10 rounded-lg border border-blue-200 px-3 text-xs font-semibold text-blue-800 dark:border-blue-900 dark:text-blue-200"
                >
                  {item.appointmentDate
                    ? (en ? 'Reschedule' : 'Đổi lịch hẹn')
                    : (en ? 'Schedule appointment' : 'Đặt lịch hẹn')}
                </button>
              )}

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
                        maxLength: 500,
                      },
                    ],
                    submitLabel: en ? 'Cancel pending order' : 'Hủy đơn chờ',
                    danger: true,
                    onSubmit: async (values) => {
                      const cleanReason = values.reason.trim();
                      if (cleanReason.length < 3) {
                        throw new Error(en ? 'Please enter a reason (at least 3 characters).' : 'Vui lòng nhập lý do tối thiểu 3 ký tự.');
                      }
                      await services.orders.cancelOrRefundDemo(item.id, {
                        reason: cleanReason,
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
                {en ? 'Cancel order' : 'Hủy đơn'}
              </button>}
            </div>
          )}

          {item.refundRequest && (
            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
              <span className="font-semibold">
                {item.refundRequest.status === 'PENDING'
                  ? (en ? 'Refund request: Pending Admin review' : 'Yêu cầu hoàn cọc: Chờ Admin duyệt')
                  : item.refundRequest.status === 'PROCESSING'
                    ? (en ? 'Refund request: Processing' : 'Yêu cầu hoàn cọc: Đang xử lý')
                    : item.refundRequest.status === 'REFUNDED'
                      ? (en ? 'Refund request: Refunded' : 'Yêu cầu hoàn cọc: Đã hoàn tiền')
                      : item.refundRequest.status === 'REJECTED'
                        ? (en ? 'Refund request: Rejected' : 'Yêu cầu hoàn cọc: Đã từ chối')
                        : (en ? 'Refund request: Failed' : 'Yêu cầu hoàn cọc: Lỗi xử lý')}
              </span>
              {item.refundRequest.reason ? ` — ${item.refundRequest.reason}` : ''}
            </div>
          )}

          {['ADMIN', 'SALE'].includes(role) && item.status === 'DEPOSITED' && (() => {
            const hasActiveRefund = Boolean(
              item.refundRequest && ['PENDING', 'PROCESSING'].includes(item.refundRequest.status)
            );
            const missingAppointment = !item.appointmentDate;
            const balanceDisabled = hasActiveRefund || missingAppointment;
            return (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={balanceDisabled}
                  title={
                    hasActiveRefund
                      ? (en
                          ? 'Disabled while a deposit refund request is pending or processing.'
                          : 'Tạm khóa khi đơn đang có yêu cầu hoàn cọc chờ duyệt hoặc đang xử lý.')
                      : missingAppointment
                        ? (en
                            ? 'Schedule an appointment before recording dealership balance payment.'
                            : 'Cần đặt lịch hẹn nhận xe trước khi ghi nhận số dư tại đại lý.')
                        : undefined
                  }
                  onClick={() => setConfirmBalanceOrder(item)}
                  className="min-h-10 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {en ? `Record dealership balance · ${formatVnd(balanceAmount, language)}` : `Ghi nhận số dư tại đại lý · ${formatVnd(balanceAmount, language)}`}
                </button>
                {(!item.refundRequest || ['REJECTED', 'FAILED'].includes(item.refundRequest.status)) && (
                <button
                  type="button"
                  onClick={() =>
                    openActionForm({
                      title: en ? 'Request deposit refund' : 'Yêu cầu hoàn cọc',
                      description: en
                        ? 'Send a deposit refund request to Admin for review and Stripe refund approval.'
                        : 'Gửi yêu cầu hoàn tiền cọc lên Quản trị viên (Admin) xem xét và phê duyệt hoàn qua Stripe.',
                      fields: [
                        {
                          key: 'reason',
                          label: en ? 'Refund reason' : 'Lý do hoàn cọc',
                          type: 'textarea',
                          required: true,
                          maxLength: 980,
                        },
                      ],
                      submitLabel: en ? 'Send refund request' : 'Gửi yêu cầu hoàn cọc',
                      danger: true,
                      onSubmit: async (values) => {
                        const cleanReason = values.reason.trim();
                        if (cleanReason.length < 8) {
                          throw new Error(
                            en
                              ? 'Please enter a reason (at least 8 characters).'
                              : 'Vui lòng nhập lý do tối thiểu 8 ký tự.'
                          );
                        }
                        await services.orders.requestDepositRefund(item.id, cleanReason);
                        setNotice(
                          en
                            ? 'Deposit refund request sent to Admin for review.'
                            : 'Đã gửi yêu cầu hoàn cọc tới quản trị viên.'
                        );
                        await load();
                      },
                    })
                  }
                  className="min-h-10 rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
                >
                  {en ? 'Request deposit refund' : 'Yêu cầu hoàn cọc'}
                </button>
              )}
              </div>
            );
          })()}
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
          <ImageWithFallback
            src={item.image ?? ''}
            alt=""
            className="size-16 shrink-0 rounded-xl bg-slate-100 dark:bg-slate-800"
          />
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
                      setError(
                        getStaffFailureText(
                          cause,
                          en,
                          en ? 'Could not reassign customer.' : 'Không thể bàn giao khách hàng.'
                        )
                      );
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

            {item.status === 'COMPLETED' ? (
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                {getStatusName(item.status, en)}
              </span>
            ) : (
              <button
                onClick={() => {
                  setOutcomeTask(item);
                  setOutcome('CONTACTED');
                  setCallbackDate('');
                  setNote('');
                  setOutcomeError('');
                }}
                className="min-h-10 rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white"
              >
                <Check className="mr-1 inline size-3.5" />
                {en ? 'Record' : 'Ghi nhận'}
              </button>
            )}
          </div>
        </article>
      );
    }

    // 6. Inventory Hold Row
    if ('expiresAt' in item && 'vehicleId' in item && 'customerName' in item) {
      return (
        <article
          key={item.id}
          className={`${PANEL_STYLE} flex flex-wrap items-center justify-between gap-3 p-4`}
        >
          <div>
            <p className="font-semibold">{item.customerName}</p>
            <p className="mt-1 text-xs text-slate-500">
              {en ? 'Hold ends' : 'Giữ xe đến'} {formatDateTime(item.expiresAt, language)}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              to={`/staff/seller/holds/${item.id}`}
              className="inline-flex min-h-10 items-center rounded-lg border border-blue-200 px-3 text-xs font-semibold text-blue-800 dark:border-blue-900 dark:text-blue-200"
            >
              {en ? 'View hold' : 'Chi tiết'}
            </Link>
            {!item.depositReceivedAt && (
              <button
                onClick={() => setConfirmReleaseHoldId(item.id)}
                className="min-h-10 rounded-lg border border-rose-200 px-3 text-xs font-semibold text-rose-700 dark:border-rose-900 dark:text-rose-300"
              >
                {en ? 'Release' : 'Nhả xe'}
              </button>
            )}
          </div>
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
                        maxLength: 120,
                      },
                      {
                        key: 'email',
                        label: 'Email',
                        type: 'email',
                        value: item.account.email,
                        required: true,
                        maxLength: 160,
                      },
                      {
                        key: 'phone',
                        label: en ? 'Phone' : 'Số điện thoại',
                        type: 'tel',
                        value: item.account.phone,
                        required: true,
                        maxLength: 15,
                      },
                    ],
                    submitLabel: en ? 'Save changes' : 'Lưu thay đổi',
                    onSubmit: async (values) => {
                      const cleanName = values.name.trim();
                      const cleanEmail = values.email.trim();
                      const cleanPhone = values.phone.trim();
                      if (!cleanName || !cleanEmail || !cleanPhone) {
                        throw new Error(en ? 'Complete all staff fields.' : 'Vui lòng nhập đầy đủ họ tên, email và SĐT.');
                      }
                      await services.staff.update(item.account.id, {
                        name: cleanName,
                        email: cleanEmail,
                        phone: cleanPhone,
                      });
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

                  let holds: InventoryHold[] = [];
                  try {
                    holds = await services.holds.list({
                      sellerId: item.account.id,
                      status: 'ACTIVE',
                    });
                  } catch (cause) {
                    setError(getStaffFailureText(cause, en, en ? 'Could not load seller holds.' : 'Không tải được danh sách giữ xe của nhân viên.'));
                    return;
                  }

                  openActionForm({
                    title: en
                      ? 'Hand over Seller assignments'
                      : 'Bàn giao khách phụ trách',
                    description: en
                      ? `This will reassign ${item.assignedLeadIds.length} leads and transfer or release ${holds.length} active vehicle holds.`
                      : `Thao tác chuyển ${item.assignedLeadIds.length} khách và xử lý ${holds.length} phiên giữ xe đang mở.`,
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
                          ? 'I confirm handoff of assigned leads and active holds.'
                          : 'Tôi xác nhận bàn giao khách và các lượt giữ xe đang mở.',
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
      const approvalExpired = Date.parse(item.expiresAt) <= Date.now();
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

            <span className={`rounded-full px-2.5 py-1 text-xs ${approvalExpired && item.status === 'PENDING' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50'}`}>
              {approvalExpired && item.status === 'PENDING'
                ? (en ? 'Expired' : 'Hết hạn')
                : getStatusName(item.status, en)}
            </span>
          </div>

          {role === 'ADMIN' && item.status === 'PENDING' && (
            <div className="mt-3 flex gap-2">
              <button
                disabled={approvalExpired || approvalBusy}
                onClick={async () => {
                  setApprovalBusy(true);
                  try {
                    await services.approvals.decide(item.id, 'APPROVED');
                    setNotice(en ? 'Request approved.' : 'Đã duyệt yêu cầu.');
                    await load();
                  } catch (cause) {
                    setError(
                      getStaffFailureText(
                        cause,
                        en,
                        en ? 'Could not approve request.' : 'Không thể duyệt yêu cầu.'
                      )
                    );
                    await load();
                  } finally {
                    setApprovalBusy(false);
                  }
                }}
                className="min-h-10 rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white disabled:opacity-40"
              >
                {en ? 'Approve' : 'Duyệt'}
              </button>

              <button
                disabled={approvalExpired}
                onClick={() =>
                  openActionForm({
                    title: en ? 'Reject approval request' : 'Từ chối yêu cầu duyệt',
                    fields: [
                      {
                        key: 'reason',
                        label: en ? 'Reason' : 'Lý do',
                        type: 'textarea',
                        required: true,
                        maxLength: 500,
                      },
                    ],
                    submitLabel: en ? 'Reject request' : 'Từ chối yêu cầu',
                    danger: true,
                    onSubmit: async (values) => {
                      const cleanReason = values.reason.trim();
                      if (cleanReason.length < 3) {
                        throw new Error(en ? 'Enter a rejection reason (at least 3 characters).' : 'Nhập lý do từ chối tối thiểu 3 ký tự.');
                      }
                      await services.approvals.decide(
                        item.id,
                        'REJECTED',
                        cleanReason
                      );
                      setNotice(en ? 'Request rejected.' : 'Đã từ chối yêu cầu.');
                      await load();
                    },
                  })
                }
                className="min-h-10 rounded-lg border border-slate-200 px-3 text-xs font-semibold disabled:opacity-40 dark:border-slate-700"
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
              label={en ? 'Confirmed deposits' : 'Tiền cọc đã xác nhận'}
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
              setApprovalType('HOLD_EXTENSION');
              setApprovalError('');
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
        <p className="-mt-2 mb-3 text-xs text-slate-500" role="status">
          {en ? 'Updating results…' : 'Đang cập nhật kết quả…'}
        </p>
      )}
      {!loading && (isInventory || (isCrmWorkflow && !params.customerId)) && (
        <p className="-mt-2 mb-3 text-xs text-slate-500">
          {rows.length} {en ? 'results' : 'kết quả'}
        </p>
      )}

      {/* Inventory Creation Admin Controls */}
      {isInventory && role === 'ADMIN' && (
        <div className="mb-4">
          <button
            onClick={() => {
              const sourceModels = adminProducts.length ? adminProducts : models;
              const firstModel = sourceModels[0];
              setNewModelId(firstModel?.id ?? '');
              setNewVariantId(firstModel?.variants?.[0]?.id ?? '');
              setNewColor(firstModel?.variants?.[0]?.color ?? '');
              setCreateVinError('');
              setCreateVinOpen(true);
            }}
            className="min-h-11 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white"
          >
            {en ? 'Add vehicle' : 'Thêm xe vào kho'}
          </button>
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
            if (creatingStaff) return;
            setCreatingStaff(true);
            try {
              await services.staff.create({
                name: staffName.trim(),
                email: staffEmail.trim(),
                phone: staffPhone.trim(),
                department: en ? 'Sales' : 'Bán hàng',
              });
              setStaffName('');
              setStaffEmail('');
              setStaffPhone('');
              setCreateStaffOpen(false);
              setNotice(
                en
                  ? 'Seller account added to roster.'
                  : 'Đã thêm nhân viên vào danh sách.'
              );
              await load();
            } catch (cause) {
              setError(
                getStaffFailureText(
                  cause,
                  en,
                  en ? 'Could not create seller.' : 'Không thể tạo nhân viên.'
                )
              );
            } finally {
              setCreatingStaff(false);
            }
          }}
          className="mb-5 grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-3"
        >
          <label className="text-sm font-medium">
            {en ? 'Full name' : 'Họ tên'}
            <input
              required
              maxLength={120}
              value={staffName}
              onChange={(event) => setStaffName(event.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>

          <label className="text-sm font-medium">
            Email
            <input
              required
              maxLength={160}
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
              maxLength={15}
              type="tel"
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
            <button disabled={creatingStaff} className="min-h-11 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white disabled:opacity-50">
              {creatingStaff ? (en ? 'Creating…' : 'Đang tạo…') : (en ? 'Create seller account' : 'Tạo tài khoản nhân viên')}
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
          {createVinError && (
            <p role="alert" className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200">
              {createVinError}
            </p>
          )}

          {(() => {
            const sourceModels = adminProducts.length ? adminProducts : models;
            const pickedModel = sourceModels.find((item) => item.id === newModelId);
            const variants = pickedModel?.variants ?? [];
            const normalizedVin = newVin.trim().toUpperCase();
            const canSubmit = VIN_REGEX.test(normalizedVin) && Boolean(newModelId) && Boolean(newVariantId || newColor.trim());
            return (
              <>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <label className="text-sm font-medium">
                    {en ? 'VIN (17 characters)' : 'Số khung VIN (17 ký tự)'}
                    <input
                      maxLength={17}
                      value={newVin}
                      onChange={(event) => {
                        setNewVin(event.target.value.toUpperCase());
                        setCreateVinError('');
                      }}
                      placeholder="RLHJK0309PY000123"
                      className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 font-mono uppercase dark:border-slate-700 dark:bg-slate-950"
                    />
                  </label>

                  <label className="text-sm font-medium">
                    {en ? 'Model' : 'Mẫu xe'}
                    <select
                      value={newModelId}
                      onChange={(event) => {
                        const nextId = event.target.value;
                        const nextModel = sourceModels.find((m) => m.id === nextId);
                        setNewModelId(nextId);
                        setNewVariantId(nextModel?.variants?.[0]?.id ?? '');
                        setNewColor(nextModel?.variants?.[0]?.color ?? '');
                        setCreateVinError('');
                      }}
                      className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950"
                    >
                      {sourceModels.map((model) => (
                        <option key={model.id} value={model.id}>
                          {en ? model.nameEn || model.name : model.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="text-sm font-medium">
                    {en ? 'Color variant' : 'Phiên bản màu'}
                    {variants.length > 0 ? (
                      <select
                        value={newVariantId}
                        onChange={(event) => {
                          const vId = event.target.value;
                          const matched = variants.find((v) => v.id === vId);
                          setNewVariantId(vId);
                          setNewColor(matched?.color ?? '');
                          setCreateVinError('');
                        }}
                        className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950"
                      >
                        <option value="">{en ? 'Select color' : 'Chọn màu xe'}</option>
                        {variants.map((variant) => (
                          <option key={variant.id} value={variant.id}>
                            {formatVehicleColor(variant.color, language)}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        value={newColor}
                        onChange={(event) => setNewColor(event.target.value)}
                        className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-950"
                      />
                    )}
                  </label>
                </div>

                <div className="mt-4 flex gap-2">
                  <button
                    onClick={() => {
                      setCreateVinOpen(false);
                      setCreateVinError('');
                    }}
                    className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold dark:border-slate-700"
                  >
                    {en ? 'Cancel' : 'Hủy'}
                  </button>

                  <button
                    disabled={!canSubmit}
                    onClick={async () => {
                      if (!pickedModel) return;
                      setCreateVinError('');
                      try {
                        await services.inventory.create({
                          modelId: pickedModel.id,
                          variantId: newVariantId || undefined,
                          modelName: pickedModel.name,
                          vinNumber: normalizedVin,
                          color: (variants.find((v) => v.id === newVariantId)?.color ?? newColor).trim(),
                          status: 'AVAILABLE',
                        });
                        setCreateVinOpen(false);
                        setNewVin('');
                        setNewColor('');
                        setNewVariantId('');
                        setNotice(
                          en ? 'Vehicle added to stock.' : 'Đã thêm xe vào tồn kho.'
                        );
                        await load();
                      } catch (cause) {
                        setCreateVinError(
                          getStaffFailureText(
                            cause,
                            en,
                            en ? 'Could not add this VIN.' : 'Không thể thêm VIN này.'
                          )
                        );
                      }
                    }}
                    className="min-h-11 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white disabled:opacity-40"
                  >
                    {en ? 'Add to stock' : 'Thêm vào kho'}
                  </button>
                </div>
              </>
            );
          })()}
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
                ? 'This VIN does not exist in showroom stock.'
                : 'VIN này không tồn tại trong tồn kho.'}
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

      {isCrmWorkflow && params.customerId ? (
        <CustomerHistory
          rows={rows}
          customerId={params.customerId}
          language={language}
        />
      ) : loading && rows.length === 0 ? (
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
              {selected.vinNumber} · {systemConfig.reservationHoldHours || 48} {en ? 'hours' : 'giờ'}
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
            {outcomeError && (
              <p role="alert" className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200">
                {outcomeError}
              </p>
            )}

            <label className="mt-4 block text-sm font-medium">
              {en ? 'Outcome' : 'Kết quả'}
              <select
                value={outcome}
                onChange={(event) => {
                  const nextOutcome = event.target.value as FollowUpOutcome;
                  setOutcome(nextOutcome);
                  if (!['CALL_BACK', 'NO_ANSWER'].includes(nextOutcome)) {
                    setCallbackDate('');
                  }
                  setOutcomeError('');
                }}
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
                maxLength={500}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                className="mt-1 min-h-20 w-full rounded-xl border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-950"
              />
            </label>

            <div className="mt-4 flex gap-2">
              <button
                onClick={() => {
                  setOutcomeTask(null);
                  setOutcomeError('');
                }}
                className="min-h-11 flex-1 rounded-xl border border-slate-200 text-sm font-semibold dark:border-slate-700"
              >
                {en ? 'Cancel' : 'Hủy'}
              </button>
              <button
                disabled={outcomeBusy}
                onClick={async () => {
                  if (outcomeBusy) return;
                  setOutcomeError('');
                  const needsFutureCallback = outcome === 'CALL_BACK';
                  if (needsFutureCallback && !callbackDate) {
                    setOutcomeError(en ? 'Choose a callback date and time.' : 'Vui lòng chọn ngày giờ gọi lại.');
                    return;
                  }
                  let callbackIso: string | undefined;
                  if (['CALL_BACK', 'NO_ANSWER'].includes(outcome) && callbackDate) {
                    const ts = Date.parse(callbackDate);
                    if (!Number.isFinite(ts) || ts <= Date.now()) {
                      setOutcomeError(en ? 'Callback time must be in the future.' : 'Thời gian gọi lại phải ở trong tương lai.');
                      return;
                    }
                    callbackIso = new Date(ts).toISOString();
                  }
                  setOutcomeBusy(true);
                  try {
                    await services.crm.tasks.recordOutcome(
                      outcomeTask.id,
                      outcome,
                      note.trim(),
                      callbackIso
                    );
                    setOutcomeTask(null);
                    setNotice(
                      en ? 'Follow-up outcome saved.' : 'Đã lưu kết quả chăm sóc.'
                    );
                    await load();
                  } catch (cause) {
                    setOutcomeError(
                      getStaffFailureText(
                        cause,
                        en,
                        en ? 'Could not save outcome.' : 'Không thể lưu kết quả chăm sóc.'
                      )
                    );
                  } finally {
                    setOutcomeBusy(false);
                  }
                }}
                className="min-h-11 flex-1 rounded-xl bg-blue-700 text-sm font-semibold text-white disabled:opacity-50"
              >
                {outcomeBusy ? (en ? 'Saving…' : 'Đang lưu…') : (en ? 'Save outcome' : 'Lưu kết quả')}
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
                      maxLength={field.maxLength}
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
                      maxLength={field.maxLength}
                      pattern={field.pattern}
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
                  {field.helper && (
                    <span className="mt-1 block text-xs font-normal text-slate-500">
                      {field.helper}
                    </span>
                  )}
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
          onDeleteImage={async (imageId) => {
            await services.products.deleteImage(productEditor.id, imageId);
          }}
          onMediaChange={load}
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
              throw new Error(
                getStaffFailureText(
                  cause,
                  en,
                  en ? 'Could not update this product.' : 'Không thể cập nhật sản phẩm.'
                )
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
              {en ? 'Request hold extension' : 'Yêu cầu gia hạn giữ xe'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {en
                ? 'Requests remain pending for admin review for 10 minutes.'
                : 'Yêu cầu có hiệu lực chờ quản trị viên duyệt trong 10 phút.'}
            </p>
            {approvalError && (
              <p role="alert" className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200">
                {approvalError}
              </p>
            )}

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
                <option value="HOLD_EXTENSION">
                  {en ? 'Hold extension (hours)' : 'Gia hạn giữ xe (giờ)'}
                </option>
              </select>
            </label>

            <label className="mt-3 block text-sm font-medium">
              {en ? 'Additional hours requested (1–168)' : 'Số giờ gia hạn thêm (1–168)'}
              <input
                min="1"
                max="168"
                step="1"
                type="number"
                value={approvalAmount}
                onChange={(event) => {
                  setApprovalAmount(event.target.value);
                  setApprovalError('');
                }}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-950"
              />
            </label>

            <label className="mt-3 block text-sm font-medium">
              {en ? 'Business reason' : 'Lý do nghiệp vụ'}
              <textarea
                maxLength={500}
                value={reason}
                onChange={(event) => {
                  setReason(event.target.value);
                  setApprovalError('');
                }}
                className="mt-1 min-h-20 w-full rounded-xl border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-950"
              />
            </label>

            <label className="mt-3 block text-sm font-medium">
              {en ? 'Vehicle hold' : 'Lượt giữ xe'}
              <select
                value={approvalVehicleId}
                onChange={(event) => {
                  setApprovalVehicleId(event.target.value);
                  setApprovalError('');
                }}
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="">{en ? 'Choose a vehicle hold' : 'Chọn xe cần gia hạn'}</option>
                {rows.filter((row): row is InventoryHold => 'vehicleId' in row && 'expiresAt' in row && row.status === 'ACTIVE' && Date.parse(row.expiresAt) > Date.now()).map((hold) => <option key={hold.vehicleId} value={hold.vehicleId}>{hold.customerName} · {hold.vehicleId.slice(0, 8)}</option>)}
              </select>
            </label>

            <div className="mt-4 flex gap-2">
              <button
                onClick={() => {
                  setApprovalOpen(false);
                  setApprovalError('');
                }}
                className="min-h-11 flex-1 rounded-xl border border-slate-200 text-sm font-semibold dark:border-slate-700"
              >
                {en ? 'Cancel' : 'Hủy'}
              </button>
              <button
                disabled={
                  approvalBusy ||
                  !reason.trim() ||
                  !approvalVehicleId ||
                  !Number.isInteger(Number(approvalAmount)) ||
                  Number(approvalAmount) < 1 ||
                  Number(approvalAmount) > 168
                }
                onClick={async () => {
                  if (approvalBusy) return;
                  setApprovalError('');
                  setApprovalBusy(true);
                  try {
                    await services.approvals.create({
                      type: 'HOLD_EXTENSION',
                      requestedValue: Number(approvalAmount),
                      reason: reason.trim(),
                      vehicleId: approvalVehicleId,
                    });
                    setApprovalOpen(false);
                    setNotice(
                      en ? 'Request sent to Admin.' : 'Đã gửi yêu cầu đến Admin.'
                    );
                    await load();
                  } catch (cause) {
                    setApprovalError(
                      getStaffFailureText(
                        cause,
                        en,
                        en ? 'Could not send request.' : 'Không thể gửi yêu cầu.'
                      )
                    );
                  } finally {
                    setApprovalBusy(false);
                  }
                }}
                className="min-h-11 flex-1 rounded-xl bg-blue-700 text-sm font-semibold text-white disabled:opacity-40"
              >
                {approvalBusy ? (en ? 'Sending…' : 'Đang gửi…') : (en ? 'Submit request' : 'Gửi yêu cầu')}
              </button>
            </div>
          </section>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmCompleteOrder)}
        title={en ? 'Confirm final vehicle handover?' : 'Xác nhận hoàn tất bàn giao xe?'}
        description={
          confirmCompleteOrder
            ? en
              ? `Order ${confirmCompleteOrder.orderCode} will be marked COMPLETED and VIN ${confirmCompleteOrder.vinNumber ?? ''} will be permanently marked SOLD.`
              : `Đơn ${confirmCompleteOrder.orderCode} sẽ chuyển sang Hoàn tất và VIN ${confirmCompleteOrder.vinNumber ?? ''} sẽ chuyển sang Đã bán.`
            : ''
        }
        confirmLabel={en ? 'Complete handover' : 'Hoàn tất bàn giao'}
        cancelLabel={en ? 'Cancel' : 'Quay lại'}
        busy={confirmBusy}
        onConfirm={async () => {
          if (!confirmCompleteOrder || confirmBusy) return;
          setConfirmBusy(true);
          try {
            await services.orders.updateStatus(confirmCompleteOrder.id, 'COMPLETED');
            setConfirmCompleteOrder(null);
            setNotice(en ? 'Order completed.' : 'Đã hoàn tất đơn hàng.');
            await load();
          } catch (cause) {
            setError(getStaffFailureText(cause, en, en ? 'Could not complete order.' : 'Không thể hoàn tất đơn hàng.'));
          } finally {
            setConfirmBusy(false);
          }
        }}
        onCancel={() => setConfirmCompleteOrder(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmReleaseHoldId)}
        title={en ? 'Release vehicle hold?' : 'Nhả phiên giữ xe?'}
        description={
          en
            ? 'This ends the hold and returns the VIN to Available stock.'
            : 'Thao tác này kết thúc phiên giữ xe và trả VIN về kho Có sẵn.'
        }
        confirmLabel={en ? 'Release hold' : 'Nhả xe'}
        cancelLabel={en ? 'Keep hold' : 'Giữ lại'}
        danger
        busy={confirmBusy}
        onConfirm={() => {
          if (confirmReleaseHoldId) void release(confirmReleaseHoldId);
        }}
        onCancel={() => setConfirmReleaseHoldId(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmBalanceOrder)}
        title={en ? 'Confirm dealership balance payment?' : 'Xác nhận đã thu phần còn lại tại đại lý?'}
        description={
          confirmBalanceOrder
            ? en
              ? `Record ${formatVnd(confirmBalanceOrder.remainingBalance ?? Math.max(0, confirmBalanceOrder.totalPrice - confirmBalanceOrder.depositAmount), language)} received for order ${confirmBalanceOrder.orderCode} and move it to paperwork processing.`
              : `Ghi nhận đã thu ${formatVnd(confirmBalanceOrder.remainingBalance ?? Math.max(0, confirmBalanceOrder.totalPrice - confirmBalanceOrder.depositAmount), language)} cho đơn ${confirmBalanceOrder.orderCode} và chuyển sang xử lý giấy tờ.`
            : ''
        }
        confirmLabel={en ? 'Confirm payment' : 'Xác nhận đã thu'}
        cancelLabel={en ? 'Cancel' : 'Hủy'}
        busy={confirmBusy}
        onConfirm={() => {
          if (confirmBalanceOrder) void executeBalancePayment(confirmBalanceOrder);
        }}
        onCancel={() => setConfirmBalanceOrder(null)}
      />
    </div>
  );
};
