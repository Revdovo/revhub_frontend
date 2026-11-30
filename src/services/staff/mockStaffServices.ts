import type { ActivityEvent, ApprovalStatus, CrmLead, ExceptionRequest, FollowUpOutcome, FollowUpTask, HoldStatus, IndividualVehicle, InventoryHold, MotorbikeModel, OrderBooking, StaffAccount, StaffDemoData, StaffStatus, SystemConfig, UserAccount } from '../../types';
import type { ActivityFilters, ApprovalInput, HoldInput, InventoryFilters, LeadFilters, MockStaffStore, OrderFilters, ProductPatch, SettingsPatch, StaffHandoverInput, StaffServiceFailure, StaffServices, TaskFilters } from './contracts';
import type { AdminCustomer, AdminCustomerDetail } from './adminCustomers';

const asyncCall = async <T>(work: () => T): Promise<T> => { await Promise.resolve(); return work(); };
const failure = (code: StaffServiceFailure['code'], message: string, fieldErrors?: Record<string, string>): StaffServiceFailure => code === 'VALIDATION'
  ? { code, message, fieldErrors: fieldErrors ?? {} }
  : { code, message, retryable: code === 'TEMPORARY' };
const nextId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const addHours = (hours: number) => new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
const addDays = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
const defaultTransitions: Record<OrderBooking['status'], OrderBooking['status'][]> = {
  PENDING: ['DEPOSITED', 'CANCELLED'], DEPOSITED: ['DOCS_PROCESSING', 'CANCELLED'], DOCS_PROCESSING: ['READY_FOR_HANDOVER', 'CANCELLED'], READY_FOR_HANDOVER: ['COMPLETED', 'CANCELLED'], COMPLETED: [], CANCELLED: []
};

export const createMockStaffServices = (store: MockStaffStore, language: StaffServices['language']): StaffServices => {
  const currentUser = () => store.readCurrentUser();
  const requireStaff = () => {
    const user = currentUser();
    const membership = user && store.readStaffData().staffAccounts.find((staff) => staff.account.id === user.id);
    if (!user || !['SALE', 'ADMIN'].includes(user.role) || membership?.status !== 'ACTIVE') throw failure('FORBIDDEN', 'Active staff access required');
    return user;
  };
  const requireAdmin = () => {
    const user = requireStaff();
    if (user.role !== 'ADMIN') throw failure('FORBIDDEN', 'Admin access required');
    return user;
  };
  const log = (actor: UserAccount, action: string, entityType: string, entityId: string, summary: string, beforeValue?: string, afterValue?: string) => {
    const event: ActivityEvent = { id: nextId('activity'), actorId: actor.id, action, entityType, entityId, occurredAt: new Date().toISOString(), summary, beforeValue, afterValue };
    store.updateStaffData((data) => ({ ...data, activity: [event, ...data.activity] }));
  };
  const expireHolds = () => {
    const now = Date.now();
    const expired = store.readStaffData().holds.filter((hold) => hold.status === 'ACTIVE' && Date.parse(hold.expiresAt) <= now);
    if (!expired.length) return;
    const expiredIds = new Set(expired.map((hold) => hold.id));
    const vehicles = new Map(expired.map((hold) => [hold.vehicleId, hold]));
    store.updateStaffData((data) => ({ ...data, holds: data.holds.map((hold) => expiredIds.has(hold.id) ? { ...hold, status: 'EXPIRED' } : hold) }));
    store.updateInventory((items) => items.map((item) => vehicles.has(item.id) && item.status === 'RESERVED' ? { ...item, status: 'AVAILABLE', heldByUser: undefined, heldExpiresAt: undefined } : item));
    store.updateModels((models) => models.map((model) => {
      const count = expired.filter((hold) => store.readInventory().find((item) => item.id === hold.vehicleId)?.modelId === model.id).length;
      return count ? { ...model, stockAvailable: model.stockAvailable + count, stockReserved: Math.max(0, model.stockReserved - count) } : model;
    }));
  };
  const normalizeHoldStatuses = (holds: InventoryHold[]): InventoryHold[] => holds.map((hold) => hold.status === 'ACTIVE' && Date.parse(hold.expiresAt) <= Date.now() ? { ...hold, status: 'EXPIRED' as HoldStatus } : hold);
  const staffAccounts = (): StaffAccount[] => store.readStaffData().staffAccounts;

  return {
    language, role: currentUser()?.role ?? 'GUEST',
    customers: {
      list: (filters = {}) => asyncCall(() => {
        requireAdmin();
        const query = filters.query?.trim().toLowerCase();
        const customers: AdminCustomer[] = store.readDemoAccounts().filter((account) => account.role === 'CUST')
          .filter((account) => !query || `${account.name} ${account.phone}`.toLowerCase().includes(query))
          .map((account) => ({ id: account.id, fullName: account.name, phone: account.phone, createdAt: '' }));
        const page = filters.page ?? 1;
        const pageSize = filters.pageSize ?? 20;
        const from = (page - 1) * pageSize;
        return { data: customers.slice(from, from + pageSize), page, pageSize, total: customers.length };
      }),
      byId: (id) => asyncCall(() => {
        requireAdmin();
        const account = store.readDemoAccounts().find((item) => item.id === id && item.role === 'CUST');
        if (!account) return null;
        const detail: AdminCustomerDetail = {
          id: account.id, fullName: account.name, phone: account.phone, createdAt: '',
          orders: store.readOrders().filter((item) => item.userId === id).map((item) => ({
            id: item.id, orderCode: item.orderCode, status: item.status, totalAmount: item.totalPrice, createdAt: item.createdAt,
          })),
        };
        return detail;
      }),
    },
    inventory: {
      listPage: (filters: InventoryFilters = {}) => asyncCall(() => {
        requireStaff(); expireHolds();
        const query = filters.query?.trim().toLowerCase();
        const filtered = store.readInventory().filter((vehicle) => (!query || `${vehicle.vinNumber} ${vehicle.modelName}`.toLowerCase().includes(query)) && (!filters.status || vehicle.status === filters.status) && (!filters.category || store.readModels().some((model) => model.id === vehicle.modelId && model.category === filters.category)));
        const page = filters.page ?? 1; const pageSize = filters.pageSize ?? 20; const from = (page - 1) * pageSize;
        return { data: filtered.slice(from, from + pageSize), page, pageSize, total: filtered.length };
      }),
      list: async (filters: InventoryFilters = {}) => (await asyncCall(() => {
        requireStaff(); expireHolds(); const query = filters.query?.trim().toLowerCase();
        const filtered = store.readInventory().filter((vehicle) => (!query || `${vehicle.vinNumber} ${vehicle.modelName}`.toLowerCase().includes(query)) && (!filters.status || vehicle.status === filters.status) && (!filters.category || store.readModels().some((model) => model.id === vehicle.modelId && model.category === filters.category)));
        const page = filters.page ?? 1; const pageSize = filters.pageSize ?? 20; const from = (page - 1) * pageSize; return filtered.slice(from, from + pageSize);
      })),
      byVin: (vin) => asyncCall(() => { requireStaff(); expireHolds(); return store.readInventory().find((vehicle) => vehicle.vinNumber.toLowerCase() === vin.toLowerCase() || vehicle.id === vin) ?? null; }),
      create: (input) => asyncCall(() => {
        const actor = requireAdmin();
        if (!input.vinNumber.trim() || !input.color.trim()) throw failure('VALIDATION', 'VIN and color are required', { vinNumber: 'Required', color: 'Required' });
        if (!store.readModels().some((model) => model.id === input.modelId)) throw failure('NOT_FOUND', 'Product not found');
        if (store.readInventory().some((vehicle) => vehicle.vinNumber.toLowerCase() === input.vinNumber.toLowerCase())) throw failure('CONFLICT', 'VIN already exists');
        const vehicle = { ...input, id: nextId('vin') };
        store.updateInventory((items) => [...items, vehicle]);
        store.updateModels((models) => models.map((model) => model.id === vehicle.modelId ? { ...model, stockAvailable: model.stockAvailable + (vehicle.status === 'AVAILABLE' ? 1 : 0), stockReserved: model.stockReserved + (vehicle.status === 'RESERVED' ? 1 : 0) } : model));
        log(actor, 'INVENTORY_CREATED', 'VEHICLE', vehicle.id, `Added VIN ${vehicle.vinNumber}`);
        return vehicle;
      }),
      update: (vehicleId, patch) => asyncCall(() => {
        const actor = requireAdmin(); expireHolds(); const old = store.readInventory().find((item) => item.id === vehicleId);
        if (!old) throw failure('NOT_FOUND', 'Vehicle not found');
        if (patch.vinNumber && store.readInventory().some((item) => item.id !== vehicleId && item.vinNumber.toLowerCase() === patch.vinNumber?.toLowerCase())) throw failure('CONFLICT', 'VIN already exists');
        if (patch.modelId && !store.readModels().some((model) => model.id === patch.modelId)) throw failure('NOT_FOUND', 'Product not found');
        const hasActiveHold = store.readStaffData().holds.some((hold) => hold.vehicleId === vehicleId && hold.status === 'ACTIVE');
        const hasOpenOrder = store.readOrders().some((order) => order.vinNumber === old.vinNumber && !['COMPLETED', 'CANCELLED'].includes(order.status));
        if ((hasActiveHold || hasOpenOrder) && (patch.modelId !== undefined || patch.status !== undefined || patch.vinNumber !== undefined)) throw failure('CONFLICT', 'Resolve active hold or order before changing VIN, model, or status');
        const vehicle = { ...old, ...patch, id: old.id };
        store.updateInventory((items) => items.map((item) => item.id === vehicleId ? vehicle : item));
        const oldAvailable = old.status === 'AVAILABLE' ? 1 : 0; const oldReserved = old.status === 'RESERVED' ? 1 : 0;
        const newAvailable = vehicle.status === 'AVAILABLE' ? 1 : 0; const newReserved = vehicle.status === 'RESERVED' ? 1 : 0;
        store.updateModels((models) => models.map((model) => {
          const removeOld = model.id === old.modelId; const addNew = model.id === vehicle.modelId;
          return {
            ...model,
            stockAvailable: Math.max(0, model.stockAvailable - (removeOld ? oldAvailable : 0) + (addNew ? newAvailable : 0)),
            stockReserved: Math.max(0, model.stockReserved - (removeOld ? oldReserved : 0) + (addNew ? newReserved : 0))
          };
        }));
        log(actor, 'INVENTORY_UPDATED', 'VEHICLE', vehicle.id, `Updated VIN ${vehicle.vinNumber}`);
        return vehicle;
      }),
      deactivate: (vehicleId) => asyncCall(() => {
        const actor = requireAdmin(); expireHolds(); const vehicle = store.readInventory().find((item) => item.id === vehicleId);
        if (!vehicle) throw failure('NOT_FOUND', 'Vehicle not found');
        const activeHold = store.readStaffData().holds.some((hold) => hold.vehicleId === vehicleId && hold.status === 'ACTIVE');
        const openOrder = store.readOrders().some((order) => order.vinNumber === vehicle.vinNumber && !['COMPLETED', 'CANCELLED'].includes(order.status));
        if (activeHold || openOrder) throw failure('CONFLICT', 'Resolve active hold or order before removing vehicle');
        store.updateInventory((items) => items.filter((item) => item.id !== vehicleId));
        store.updateModels((models) => models.map((model) => model.id === vehicle.modelId ? { ...model, stockAvailable: Math.max(0, model.stockAvailable - (vehicle.status === 'AVAILABLE' ? 1 : 0)), stockReserved: Math.max(0, model.stockReserved - (vehicle.status === 'RESERVED' ? 1 : 0)) } : model));
        log(actor, 'INVENTORY_REMOVED', 'VEHICLE', vehicleId, `Removed VIN ${vehicle.vinNumber}`);
      })
    },
    holds: {
      list: (filters = {}) => asyncCall(() => {
        requireStaff(); expireHolds();
        return normalizeHoldStatuses(store.readStaffData().holds).filter((hold) => (!filters.sellerId || hold.sellerId === filters.sellerId) && (!filters.status || hold.status === filters.status));
      }),
      byVehicle: (vehicleId) => asyncCall(() => { requireStaff(); expireHolds(); return normalizeHoldStatuses(store.readStaffData().holds).find((hold) => hold.vehicleId === vehicleId && hold.status === 'ACTIVE') ?? null; }),
      byId: (holdId) => asyncCall(() => { requireStaff(); expireHolds(); return normalizeHoldStatuses(store.readStaffData().holds).find((hold) => hold.id === holdId) ?? null; }),
      create: (input: HoldInput) => asyncCall(() => {
        const actor = requireStaff();
        if (!input.customerName.trim() || !input.customerPhone.trim()) throw failure('VALIDATION', 'Customer contact is required', { customerName: 'Required', customerPhone: 'Required' });
        if (input.customerPhone.replace(/\D/g, '').length < 9) throw failure('VALIDATION', 'Enter a valid customer phone number', { customerPhone: 'Invalid phone number' });
        expireHolds();
        const vehicle = store.readInventory().find((item) => item.id === input.vehicleId);
        if (!vehicle) throw failure('NOT_FOUND', 'Vehicle not found');
        if (vehicle.status !== 'AVAILABLE') throw failure('CONFLICT', 'Vehicle is no longer available');
        const now = new Date().toISOString(); const expiresAt = addHours(input.durationHours ?? store.readConfig().reservationHoldHours ?? 48);
        const hold: InventoryHold = { id: nextId('hold'), vehicleId: vehicle.id, sellerId: actor.id, customerName: input.customerName.trim(), customerPhone: input.customerPhone.trim(), status: 'ACTIVE', createdAt: now, expiresAt, depositAmount: 2_000_000 };
        store.updateStaffData((data) => {
          const matchingLead = data.leads.find((lead) => lead.phone === hold.customerPhone);
          const lead: CrmLead = matchingLead ?? { id: nextId('lead'), name: hold.customerName, phone: hold.customerPhone, ownerSellerId: actor.id, status: 'ACTIVE', relatedOrderIds: [], createdAt: now };
          return { ...data, holds: [...data.holds, hold], leads: matchingLead ? data.leads : [...data.leads, lead], followUpTasks: matchingLead ? data.followUpTasks : [...data.followUpTasks, { id: nextId('task'), leadId: lead.id, ownerSellerId: actor.id, description: 'Follow up on vehicle reservation', dueAt: expiresAt, status: 'PENDING', attempts: 0 }] };
        });
        store.updateInventory((items) => items.map((item) => item.id === vehicle.id ? { ...item, status: 'RESERVED', heldByUser: hold.customerName, heldExpiresAt: expiresAt } : item));
        store.updateModels((models) => models.map((model) => model.id === vehicle.modelId ? { ...model, stockAvailable: Math.max(0, model.stockAvailable - 1), stockReserved: model.stockReserved + 1 } : model));
        log(actor, 'VEHICLE_HELD', 'VEHICLE', vehicle.id, `Held ${vehicle.vinNumber} for ${hold.customerName}`);
        return hold;
      }),
      extend: (holdId, additionalHours = 24) => asyncCall(() => {
        const actor = requireStaff(); expireHolds();
        const hold = store.readStaffData().holds.find((item) => item.id === holdId);
        if (!hold) throw failure('NOT_FOUND', 'Hold not found');
        if (actor.role !== 'ADMIN' && hold.sellerId !== actor.id) throw failure('FORBIDDEN', 'Cannot extend another seller’s hold');
        if (hold.status !== 'ACTIVE' || Date.parse(hold.expiresAt) <= Date.now()) throw failure('CONFLICT', 'Hold is no longer active');
        const expiresAt = new Date(Date.parse(hold.expiresAt) + additionalHours * 3_600_000).toISOString();
        const updated = { ...hold, expiresAt };
        store.updateStaffData((data) => ({ ...data, holds: data.holds.map((item) => item.id === holdId ? updated : item) }));
        store.updateInventory((items) => items.map((item) => item.id === hold.vehicleId ? { ...item, heldExpiresAt: expiresAt } : item));
        log(actor, 'VEHICLE_HOLD_EXTENDED', 'VEHICLE', hold.vehicleId, `Extended hold for ${hold.customerName}`);
        return updated;
      }),
      release: (holdId) => asyncCall(() => {
        const actor = requireStaff(); expireHolds(); const hold = store.readStaffData().holds.find((item) => item.id === holdId);
        if (!hold) throw failure('NOT_FOUND', 'Hold not found');
        if (actor.role !== 'ADMIN' && hold.sellerId !== actor.id) throw failure('FORBIDDEN', 'Cannot release another seller’s hold');
        if (hold.status !== 'ACTIVE') throw failure('CONFLICT', 'Hold is no longer active');
        const vehicle = store.readInventory().find((item) => item.id === hold.vehicleId);
        if (!vehicle || vehicle.status !== 'RESERVED') throw failure('CONFLICT', 'Vehicle is no longer held');
        store.updateStaffData((data) => ({ ...data, holds: data.holds.map((item) => item.id === holdId ? { ...item, status: 'RELEASED', releasedAt: new Date().toISOString() } : item) }));
        store.updateInventory((items) => items.map((item) => item.id === vehicle.id ? { ...item, status: 'AVAILABLE', heldByUser: undefined, heldExpiresAt: undefined } : item));
        store.updateModels((models) => models.map((model) => model.id === vehicle.modelId ? { ...model, stockAvailable: model.stockAvailable + 1, stockReserved: Math.max(0, model.stockReserved - 1) } : model));
        log(actor, 'VEHICLE_HOLD_RELEASED', 'VEHICLE', vehicle.id, `Released hold for ${vehicle.vinNumber}`);
      })
    },
    crm: {
      leads: {
        list: (filters: LeadFilters = {}) => asyncCall(() => {
          const actor = requireStaff(); const query = filters.query?.trim().toLowerCase();
          return store.readStaffData().leads.filter((lead) => (actor.role === 'ADMIN' || lead.ownerSellerId === actor.id) && (!filters.ownerSellerId || lead.ownerSellerId === filters.ownerSellerId) && (!filters.status || lead.status === filters.status) && (!query || `${lead.name} ${lead.phone}`.toLowerCase().includes(query)));
        }),
        byId: (id) => asyncCall(() => { const actor = requireStaff(); const lead = store.readStaffData().leads.find((item) => item.id === id); if (lead && actor.role !== 'ADMIN' && lead.ownerSellerId !== actor.id) throw failure('FORBIDDEN', 'Lead is assigned to another seller'); return lead ?? null; }),
        reassign: (id, ownerSellerId) => asyncCall(() => {
          const actor = requireAdmin(); const lead = store.readStaffData().leads.find((item) => item.id === id); const owner = staffAccounts().find((item) => item.account.id === ownerSellerId && item.status === 'ACTIVE' && item.account.role === 'SALE');
          if (!lead || !owner) throw failure('NOT_FOUND', 'Lead or active seller not found');
          store.updateStaffData((data) => ({
            ...data,
            leads: data.leads.map((item) => item.id === id ? { ...item, ownerSellerId } : item),
            followUpTasks: data.followUpTasks.map((task) => task.leadId === id ? { ...task, ownerSellerId } : task),
            staffAccounts: data.staffAccounts.map((staff) => staff.account.id === ownerSellerId
              ? { ...staff, assignedLeadIds: [...new Set([...staff.assignedLeadIds, id])] }
              : staff.account.id === lead.ownerSellerId
                ? { ...staff, assignedLeadIds: staff.assignedLeadIds.filter((leadId) => leadId !== id) }
                : staff)
          }));
          log(actor, 'LEAD_REASSIGNED', 'LEAD', id, `Assigned lead to ${owner.account.name}`, lead.ownerSellerId, ownerSellerId);
          return { ...lead, ownerSellerId };
        })
      },
      tasks: {
        list: (filters: TaskFilters = {}) => asyncCall(() => {
          const actor = requireStaff(); const ownerId = filters.ownerId ?? (actor.role === 'ADMIN' ? undefined : actor.id);
          if (actor.role !== 'ADMIN' && ownerId !== actor.id) throw failure('FORBIDDEN', 'Cannot view another seller’s tasks');
          return store.readStaffData().followUpTasks.filter((task) => (!ownerId || task.ownerSellerId === ownerId) && (!filters.status || task.status === filters.status) && (!filters.dueBefore || task.dueAt <= filters.dueBefore));
        }),
        recordOutcome: (taskId, outcome, note, callbackAt) => asyncCall(() => {
          const actor = requireStaff(); if (!outcome) throw failure('VALIDATION', 'Outcome is required', { outcome: 'Required' });
          const data = store.readStaffData(); const task = data.followUpTasks.find((item) => item.id === taskId);
          if (!task) throw failure('NOT_FOUND', 'Follow-up task not found');
          if (actor.role !== 'ADMIN' && task.ownerSellerId !== actor.id) throw failure('FORBIDDEN', 'Cannot update another seller’s task');
          const lead = data.leads.find((item) => item.id === task.leadId); if (!lead) throw failure('NOT_FOUND', 'Lead not found');
          const updatedTask: FollowUpTask = { ...task, status: 'COMPLETED', attempts: outcome === 'NO_ANSWER' ? task.attempts + 1 : task.attempts, lastOutcome: outcome };
          let leads = data.leads.map((item) => item.id === lead.id ? { ...item, status: outcome === 'INVALID_PHONE' ? 'INVALID_PHONE' : outcome === 'LOST_CUSTOMER' ? 'LOST_CUSTOMER' : item.status } : item);
          let tasks = data.followUpTasks.map((item) => item.id === taskId ? updatedTask : item);
          if (outcome === 'NO_ANSWER' && updatedTask.attempts < 3) tasks = [...tasks, { id: nextId('task'), leadId: lead.id, ownerSellerId: task.ownerSellerId, description: `Follow-up attempt ${updatedTask.attempts + 1}`, dueAt: callbackAt ?? addDays(1), status: 'PENDING', attempts: updatedTask.attempts }];
          if (outcome === 'CALL_BACK') tasks = [...tasks, { id: nextId('task'), leadId: lead.id, ownerSellerId: task.ownerSellerId, description: note?.trim() || 'Call back as requested', dueAt: callbackAt ?? addDays(1), status: 'PENDING', attempts: task.attempts }];
          if (outcome === 'LOST_CUSTOMER') tasks = tasks.map((item) => item.leadId === lead.id ? { ...item, status: 'COMPLETED' } : item);
          store.updateStaffData((state) => ({ ...state, leads, followUpTasks: tasks }));
          log(actor, `CRM_${outcome}`, 'LEAD', lead.id, note?.trim() || `Follow-up outcome: ${outcome}`);
          return updatedTask;
        })
      }
    },
    orders: {
      list: (filters: OrderFilters = {}) => asyncCall(() => {
        const actor = requireStaff(); let allowedOrderIds: Set<string> | undefined;
        if (actor.role !== 'ADMIN') allowedOrderIds = new Set(store.readStaffData().leads.filter((lead) => lead.ownerSellerId === actor.id).flatMap((lead) => lead.relatedOrderIds));
        return store.readOrders().filter((order) => (!allowedOrderIds || allowedOrderIds.has(order.id)) && (!filters.assignedSellerId || store.readStaffData().leads.some((lead) => lead.ownerSellerId === filters.assignedSellerId && lead.relatedOrderIds.includes(order.id))) && (!filters.status || order.status === filters.status) && (!filters.query || `${order.orderCode} ${order.userName} ${order.vehicleModelName}`.toLowerCase().includes(filters.query.toLowerCase())));
      }),
      byId: (id) => asyncCall(() => { const actor = requireStaff(); const order = store.readOrders().find((item) => item.id === id); const assigned = store.readStaffData().leads.some((lead) => lead.ownerSellerId === actor.id && lead.relatedOrderIds.includes(id)); if (actor.role !== 'ADMIN' && order && !assigned) throw failure('FORBIDDEN', 'Order is not assigned to this seller'); return order ?? null; }),
      updateStatus: (id, nextStatus, reason) => asyncCall(() => {
        const actor = requireAdmin(); const order = store.readOrders().find((item) => item.id === id); if (!order) throw failure('NOT_FOUND', 'Order not found');
        if ((order.status === 'PENDING' && nextStatus === 'DEPOSITED') || (order.status === 'DEPOSITED' && nextStatus === 'DOCS_PROCESSING')) throw failure('CONFLICT', 'Use the verified payment action for payment statuses');
        if (!defaultTransitions[order.status].includes(nextStatus)) throw failure('CONFLICT', 'Invalid order status transition');
        if (nextStatus === 'CANCELLED' && !reason?.trim()) throw failure('VALIDATION', 'A cancellation reason is required', { reason: 'Required' });
        const updated = { ...order, status: nextStatus }; store.updateOrders((orders) => orders.map((item) => item.id === id ? updated : item));
        if ((nextStatus === 'CANCELLED' || nextStatus === 'COMPLETED') && order.vinNumber) {
          const vehicle = store.readInventory().find((item) => item.vinNumber === order.vinNumber);
          if (vehicle && vehicle.status === 'RESERVED') {
            const inventoryStatus = nextStatus === 'COMPLETED' ? 'SOLD' : 'AVAILABLE';
            store.updateInventory((items) => items.map((item) => item.id === vehicle.id ? { ...item, status: inventoryStatus, heldByUser: undefined, heldExpiresAt: undefined } : item));
            store.updateStaffData((data) => ({ ...data, holds: data.holds.map((hold) => hold.vehicleId === vehicle.id && hold.status === 'ACTIVE' ? { ...hold, status: 'RELEASED', releasedAt: new Date().toISOString() } : hold) }));
            if (nextStatus === 'CANCELLED') store.updateModels((models) => models.map((model) => model.id === vehicle.modelId ? { ...model, stockAvailable: model.stockAvailable + 1, stockReserved: Math.max(0, model.stockReserved - 1) } : model));
            else store.updateModels((models) => models.map((model) => model.id === vehicle.modelId ? { ...model, stockReserved: Math.max(0, model.stockReserved - 1) } : model));
          }
        }
        log(actor, `ORDER_${nextStatus}`, 'ORDER', id, `Order moved to ${nextStatus}`, order.status, nextStatus); return updated;
      }),
      recordBalancePayment: (id) => asyncCall(() => {
        const actor = requireStaff(); const order = store.readOrders().find((item) => item.id === id); if (!order) throw failure('NOT_FOUND', 'Order not found');
        const assigned = store.readStaffData().leads.some((lead) => lead.ownerSellerId === actor.id && lead.relatedOrderIds.includes(id));
        if (actor.role !== 'ADMIN' && !assigned) throw failure('FORBIDDEN', 'Order is not assigned to this seller');
        if (order.status !== 'DEPOSITED') throw failure('CONFLICT', 'Order deposit is not confirmed');
        const updated = { ...order, status: 'DOCS_PROCESSING' as const }; store.updateOrders((orders) => orders.map((item) => item.id === id ? updated : item));
        log(actor, 'ORDER_DOCS_PROCESSING', 'ORDER', id, 'Dealer balance recorded', order.status, updated.status); return updated;
      }),
      cancelOrRefundDemo: (id, input) => asyncCall(() => {
        const actor = requireAdmin(); if (!input.reason.trim()) throw failure('VALIDATION', 'A reason is required', { reason: 'Required' });
        const order = store.readOrders().find((item) => item.id === id); if (!order) throw failure('NOT_FOUND', 'Order not found');
        if (order.status !== 'PENDING') throw failure('CONFLICT', 'Paid orders require a separate verified refund workflow');
        const updated = { ...order, status: 'CANCELLED' as const }; store.updateOrders((orders) => orders.map((item) => item.id === id ? updated : item));
        if (order.vinNumber) {
          const vehicle = store.readInventory().find((item) => item.vinNumber === order.vinNumber);
          if (vehicle?.status === 'RESERVED') {
            store.updateInventory((items) => items.map((item) => item.id === vehicle.id ? { ...item, status: 'AVAILABLE', heldByUser: undefined, heldExpiresAt: undefined } : item));
            store.updateStaffData((data) => ({ ...data, holds: data.holds.map((hold) => hold.vehicleId === vehicle.id && hold.status === 'ACTIVE' ? { ...hold, status: 'RELEASED', releasedAt: new Date().toISOString() } : hold) }));
            store.updateModels((models) => models.map((model) => model.id === vehicle.modelId ? { ...model, stockAvailable: model.stockAvailable + 1, stockReserved: Math.max(0, model.stockReserved - 1) } : model));
          }
        }
        log(actor, 'ORDER_CANCELLED_DEMO', 'ORDER', id, `Demo cancellation/refund requested: ${input.reason}`, order.status, updated.status); return updated;
      })
    },
    products: {
      list: (query = '') => asyncCall(() => { requireAdmin(); const text = query.trim().toLowerCase(); return store.readModels().filter((model) => !text || `${model.name} ${model.nameEn ?? ''} ${model.brand}`.toLowerCase().includes(text)); }),
      incomplete: (query = '') => asyncCall(() => { requireAdmin(); const text = query.trim().toLowerCase(); return store.readModels().flatMap((product) => { const specs = product.specs as unknown as Record<string, unknown>; const fields: Array<[string, unknown]> = [['curbWeightKg', specs.curbWeightKg ?? specs.wetWeightKg], ['lengthMm', specs.lengthMm], ['widthMm', specs.widthMm], ['heightMm', specs.heightMm], ['wheelbaseMm', specs.wheelbaseMm], ['seatHeightMm', specs.seatHeightMm], ['groundClearanceMm', specs.groundClearanceMm], ...(product.category === 'ELECTRIC' ? [] : [['fuelTankL', specs.fuelTankL] as [string, unknown]]), ['frontTire', specs.frontTire], ['rearTire', specs.rearTire]]; const missingSpecs = fields.filter(([, value]) => value == null || String(value).trim() === '').map(([key]) => key); return missingSpecs.length && (!text || `${product.name} ${product.nameEn ?? ''} ${product.brand}`.toLowerCase().includes(text)) ? [{ ...product, missingSpecs, missingSpecsCount: missingSpecs.length }] : []; }); }),
      byId: (id) => asyncCall(() => { requireAdmin(); return store.readModels().find((model) => model.id === id) ?? null; }),
      update: (id, patch: ProductPatch) => asyncCall(() => {
        const actor = requireAdmin(); const old = store.readModels().find((model) => model.id === id); if (!old) throw failure('NOT_FOUND', 'Product not found');
        if (patch.basePrice !== undefined && (!Number.isFinite(patch.basePrice) || patch.basePrice <= 0)) throw failure('VALIDATION', 'Price must be greater than zero', { basePrice: 'Enter a valid price' });
        const updated = { ...old, ...patch, id: old.id }; store.updateModels((models) => models.map((model) => model.id === id ? updated : model));
        log(actor, 'PRODUCT_UPDATED', 'PRODUCT', id, `Updated ${updated.name}`, old.basePrice.toString(), updated.basePrice.toString()); return updated;
      }),
      uploadImages: (id, files) => asyncCall(() => {
        requireAdmin();
        const product = store.readModels().find((model) => model.id === id);
        if (!product) throw failure('NOT_FOUND', 'Product not found');
        if (files.length === 0 || files.length > 8) throw failure('VALIDATION', 'Select between 1 and 8 images.');
        const validTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
        if (files.some((file) => !validTypes.has(file.type) || file.size > 10 * 1024 * 1024)) {
          throw failure('VALIDATION', 'Images must be JPEG, PNG, or WebP files no larger than 10 MB.');
        }
        const images = files.map((file, index) => ({
          id: nextId('product-image'),
          url: URL.createObjectURL(file),
          sortOrder: (product.images?.length ?? 0) + index,
        }));
        const updatedImages = [...(product.images ?? []), ...images.map((image) => image.url)];
        store.updateModels((models) => models.map((model) => model.id === id
          ? { ...model, image: model.image || images[0].url, images: updatedImages }
          : model));
        return { images };
      })
    },
    staff: {
      list: () => asyncCall(() => { requireAdmin(); return staffAccounts(); }),
      create: (input) => asyncCall(() => {
        const actor = requireAdmin(); const name = input.name.trim(); const email = input.email.trim().toLowerCase();
        if (!name || !email || !input.phone.trim()) throw failure('VALIDATION', 'Name, email and phone are required', { name: 'Required', email: 'Required', phone: 'Required' });
        if (staffAccounts().some((item) => item.account.email.toLowerCase() === email)) throw failure('CONFLICT', 'Email already exists');
        const account: UserAccount = { id: nextId('seller'), email, name, phone: input.phone.trim(), department: input.department?.trim(), role: 'SALE' };
        const staff: StaffAccount = { account, status: 'ACTIVE', assignedLeadIds: [] }; store.updateStaffData((data) => ({ ...data, staffAccounts: [...data.staffAccounts, staff] }));
        log(actor, 'STAFF_CREATED', 'STAFF', account.id, `Created seller ${name}`); return staff;
      }),
      update: (id, patch) => asyncCall(() => {
        const actor = requireAdmin(); const found = staffAccounts().find((item) => item.account.id === id); if (!found) throw failure('NOT_FOUND', 'Staff account not found');
        const email = patch.email?.trim().toLowerCase(); if (email && staffAccounts().some((item) => item.account.id !== id && item.account.email.toLowerCase() === email)) throw failure('CONFLICT', 'Email already exists');
        const staff = { ...found, account: { ...found.account, ...patch, ...(email ? { email } : {}) } };
        store.updateStaffData((data) => ({ ...data, staffAccounts: data.staffAccounts.map((item) => item.account.id === id ? staff : item) }));
        log(actor, 'STAFF_UPDATED', 'STAFF', id, `Updated seller ${staff.account.name}`); return staff;
      }),
      deactivateWithHandover: (id, input: StaffHandoverInput) => asyncCall(() => {
        const actor = requireAdmin(); const staff = staffAccounts().find((item) => item.account.id === id); const replacement = staffAccounts().find((item) => item.account.id === input.replacementSellerId && item.status === 'ACTIVE' && item.account.role === 'SALE');
        if (!staff || staff.account.role !== 'SALE') throw failure('NOT_FOUND', 'Seller account not found');
        if (!replacement || replacement.account.id === id) throw failure('VALIDATION', 'Choose another active seller', { replacementSellerId: 'Required' });
        const holds = store.readStaffData().holds.filter((hold) => hold.sellerId === id && hold.status === 'ACTIVE');
        if (holds.some((hold) => !input.releaseHoldIds.includes(hold.id))) throw failure('CONFLICT', 'Resolve all active vehicle holds first');
        const actorLeads = store.readStaffData().leads.filter((lead) => lead.ownerSellerId === id);
        store.updateStaffData((data) => ({ ...data, staffAccounts: data.staffAccounts.map((item) => item.account.id === id ? { ...item, status: 'INACTIVE' } : item), leads: data.leads.map((lead) => lead.ownerSellerId === id ? { ...lead, ownerSellerId: replacement.account.id } : lead), followUpTasks: data.followUpTasks.map((task) => task.ownerSellerId === id ? { ...task, ownerSellerId: replacement.account.id } : task) }));
        holds.forEach((hold) => {
          store.updateStaffData((data) => ({ ...data, holds: data.holds.map((item) => item.id === hold.id ? { ...item, status: 'RELEASED', releasedAt: new Date().toISOString() } : item) }));
          store.updateInventory((items) => items.map((item) => item.id === hold.vehicleId ? { ...item, status: 'AVAILABLE', heldByUser: undefined, heldExpiresAt: undefined } : item));
          const vehicle = store.readInventory().find((item) => item.id === hold.vehicleId);
          if (vehicle) store.updateModels((models) => models.map((model) => model.id === vehicle.modelId ? { ...model, stockAvailable: model.stockAvailable + 1, stockReserved: Math.max(0, model.stockReserved - 1) } : model));
        });
        store.updateStaffData((data) => ({
          ...data,
          leads: data.leads.map((lead) => lead.ownerSellerId === id ? { ...lead, ownerSellerId: replacement.account.id } : lead),
          followUpTasks: data.followUpTasks.map((task) => task.ownerSellerId === id ? { ...task, ownerSellerId: replacement.account.id } : task),
          staffAccounts: data.staffAccounts.map((item) => item.account.id === id
            ? { ...item, status: 'INACTIVE', assignedLeadIds: [] }
            : item.account.id === replacement.account.id
              ? { ...item, assignedLeadIds: [...new Set([...item.assignedLeadIds, ...actorLeads.map((lead) => lead.id)])] }
              : item)
        }));
        log(actor, 'STAFF_DEACTIVATED', 'STAFF', id, `Handed off ${actorLeads.length} leads to ${replacement.account.name}`); return { ...staff, status: 'INACTIVE', assignedLeadIds: [] };
      })
    },
    approvals: {
      list: (status?: ApprovalStatus) => asyncCall(() => {
        const actor = requireStaff(); const now = Date.now();
        const expiredIds = new Set(store.readStaffData().approvals
          .filter((item) => item.status === 'PENDING' && Date.parse(item.expiresAt) <= now)
          .map((item) => item.id));
        if (expiredIds.size) {
          store.updateStaffData((data) => ({
            ...data,
            approvals: data.approvals.map((item) => expiredIds.has(item.id) ? { ...item, status: 'EXPIRED' } : item)
          }));
        }
        return store.readStaffData().approvals.filter((item) => (actor.role === 'ADMIN' || item.sellerId === actor.id) && (!status || item.status === status)).sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));
      }),
      create: (input: ApprovalInput) => asyncCall(() => {
        const actor = requireStaff(); if (actor.role !== 'SALE') throw failure('FORBIDDEN', 'Only sellers can request an exception');
        if (!input.reason.trim() || !Number.isFinite(input.requestedValue)) throw failure('VALIDATION', 'Reason and requested value are required', { reason: 'Required', requestedValue: 'Required' });
        const request: ExceptionRequest = { ...input, id: nextId('approval'), sellerId: actor.id, status: 'PENDING', createdAt: new Date().toISOString(), expiresAt: addHours(1 / 6) };
        store.updateStaffData((data) => ({ ...data, approvals: [request, ...data.approvals] })); log(actor, 'APPROVAL_REQUESTED', 'APPROVAL', request.id, `Requested ${request.type}`); return request;
      }),
      decide: (id, decision, reason) => asyncCall(() => {
        const actor = requireAdmin(); const request = store.readStaffData().approvals.find((item) => item.id === id); if (!request) throw failure('NOT_FOUND', 'Approval request not found');
        if (request.status !== 'PENDING' || Date.parse(request.expiresAt) <= Date.now()) throw failure('CONFLICT', 'Request is no longer pending');
        if (decision === 'REJECTED' && !reason?.trim()) throw failure('VALIDATION', 'A rejection reason is required', { reason: 'Required' });
        const updated = { ...request, status: decision, decisionReason: reason?.trim() }; store.updateStaffData((data) => ({ ...data, approvals: data.approvals.map((item) => item.id === id ? updated : item) }));
        log(actor, `APPROVAL_${decision}`, 'APPROVAL', id, reason?.trim() || `Request ${decision.toLowerCase()}`, request.status, decision); return updated;
      })
    },
    activity: { list: (filters: ActivityFilters = {}) => asyncCall(() => { requireAdmin(); return store.readStaffData().activity.filter((item) => (!filters.actorId || item.actorId === filters.actorId) && (!filters.entityType || item.entityType === filters.entityType) && (!filters.from || item.occurredAt >= filters.from) && (!filters.to || item.occurredAt <= filters.to)); }) },
    settings: {
      read: () => asyncCall(() => { requireAdmin(); return store.readConfig(); }),
      update: (patch: SettingsPatch) => asyncCall(() => {
        const actor = requireAdmin();
        for (const [key, value] of Object.entries(patch)) if (!Number.isFinite(value) || Number(value) < 0) throw failure('VALIDATION', 'Settings must be non-negative numbers', { [key]: 'Enter a valid number' });
        const updated = { ...store.readConfig(), ...patch }; store.updateConfig(() => updated); log(actor, 'SETTINGS_UPDATED', 'SETTINGS', 'global', 'Updated global settings'); return updated;
      })
    }
  };
};
