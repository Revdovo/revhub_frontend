import { api, ApiError } from '../apiClient';
import type { IndividualVehicle, MotorbikeModel, OrderBooking, StaffDemoData, SystemConfig, UserAccount, UserRole } from '../../types';
import type { ActivityFilters, ApprovalInput, HoldInput, InventoryFilters, InventoryPageResult, LeadFilters, OrderFilters, ProductImageUploadResult, ProductPatch, SettingsPatch, StaffHandoverInput, StaffServices, TaskFilters, IncompleteProduct } from './contracts';
import { buildCustomerListPath, mapCustomerDetail, mapCustomerListResponse } from './adminCustomers';
import { paginateAll } from './paginateAll';

type Row = Record<string, any>;
const role = (value: string): UserRole => value === 'ADMIN' ? 'ADMIN' : value === 'SELLER' ? 'SALE' : 'CUST';
const account = (row: Row): UserAccount => ({ id: row.id, email: row.email ?? '', name: row.full_name ?? row.name ?? '', role: role(row.role), phone: row.phone ?? '', department: row.department ?? undefined });
const model = (row: Row): MotorbikeModel => ({ id: row.id, name: row.name, nameEn: row.name_en ?? undefined, brand: row.brand, category: row.category, categoryEn: row.category_en ?? undefined, basePrice: Number(row.base_price), image: row.images?.[0]?.source_url ?? row.product_images?.[0]?.source_url ?? '', images: (row.images ?? row.product_images ?? []).map((image: Row) => image.source_url).filter(Boolean), imageItems: (row.images ?? row.product_images ?? []).filter((image: Row) => image.id && image.source_url).map((image: Row) => ({ id: String(image.id), url: String(image.source_url) })), variants: (row.product_variants ?? []).map((v: Row) => ({ id: String(v.id), color: String(v.color ?? ''), available: Number(v.available ?? 0) })), specs: row.specs ?? {}, highlightReason: row.highlight_reason ?? undefined, highlightReasonEn: row.highlight_reason_en ?? undefined, description: row.description ?? '', descriptionEn: row.description_en ?? undefined, isActive: row.is_active, stockAvailable: row.availability?.available ?? 0, stockReserved: row.availability?.reserved ?? row.availability?.held ?? 0, year: row.model_year, rating: Number(row.rating ?? 0), reviewsCount: row.reviews_count ?? 0, isNewArrival: row.is_new_arrival, isBestSeller: row.is_best_seller });
const vehicle = (row: Row): IndividualVehicle => { const variant = row.product_variants ?? {}; const product = variant.product_models ?? {}; const hold = (row.vehicle_holds ?? []).find((item: Row) => item.status === 'ACTIVE'); return { id: row.id, modelId: variant.product_model_id ?? product.id ?? '', modelName: product.name ?? '', vinNumber: row.vin, color: variant.color ?? '', status: row.status, activeHoldId: hold?.id, heldByUser: hold?.customer_name || row.holder_id, heldCustomerPhone: hold?.customer_phone, holdDepositReceivedAt: hold?.deposit_received_at ?? undefined, heldExpiresAt: hold?.expires_at ?? row.expires_at }; };
const order = (row: Row): OrderBooking => { const item = row.order_items?.[0] ?? {}; const fees = item.fees_snapshot ?? {}; const snap = row.checkout_snapshot ?? {}; const variant = item.variant_snapshot ?? {}; const relatedProduct = item.product ?? item.product_models ?? item.vehicle?.product_variants?.product_models ?? {}; const product = Array.isArray(relatedProduct) ? relatedProduct[0] ?? {} : relatedProduct; const appointment = (row.appointments ?? []).find((entry: Row) => entry.status === 'SCHEDULED'); const refundRows = Array.isArray(row.deposit_refund_requests) ? [...row.deposit_refund_requests].sort((a: Row, b: Row) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? ''))) : []; const latestRefund = refundRows[0]; return { id: row.id, orderCode: row.order_code, userId: row.buyer_id, userName: snap.fullName ?? '', userPhone: snap.phone ?? '', userCccd: snap.identityNumber ? `••••••${String(snap.identityNumber).slice(-4)}` : '', province: snap.province ?? '', deliveryAddress: snap.deliveryAddress, vehicleModelId: item.product_id ?? product.id ?? item.vehicle?.product_variants?.product_model_id ?? '', vehicleModelName: item.product_name_snapshot ?? product.name ?? '', vehicleImage: product.product_images?.[0]?.source_url ?? '', color: variant.color ?? item.vehicle?.product_variants?.color ?? '', vinNumber: item.vehicle?.vin, status: row.status, deliveryMethod: snap.deliveryMethod ?? 'STORE', paperworkPackage: snap.paperworkPackage ?? 'FULL', basePrice: Number(item.base_price ?? 0), registrationFee: Number(fees.registration ?? 0), licensePlateFee: Number(fees.licensePlate ?? 0), insuranceFee: Number(fees.insurance ?? 0), deliveryFee: Number(fees.delivery ?? 0), serviceFee: Number(fees.service ?? 0), totalPrice: Number(row.total_amount ?? 0), depositAmount: Number(row.deposit_amount ?? 0), remainingBalance: Math.max(0, Number(row.total_amount ?? 0) - Number(row.deposit_amount ?? 0)), createdAt: row.created_at, appointmentDate: appointment?.starts_at, refundRequest: latestRefund ? { id: String(latestRefund.id), status: latestRefund.status, reason: String(latestRefund.reason ?? ''), failureReason: latestRefund.failure_reason ?? null, createdAt: String(latestRefund.created_at ?? '') } : undefined }; };
const list = async (path: string) => {
  const [pathname, search = ''] = path.split('?');
  return paginateAll((page, pageSize) => {
    const query = new URLSearchParams(search);
    query.set('page', String(page));
    query.set('pageSize', String(pageSize));
    return api<{ data: Row[]; page: number; pageSize: number; total: number }>(`${pathname}?${query}`);
  });
};
const asLead = (row: Row): StaffDemoData['leads'][number] => ({ id: row.id, name: row.name, phone: row.phone, ownerSellerId: row.owner_seller_id ?? undefined, status: row.status, notes: row.notes ?? undefined, relatedOrderIds: row.lead_orders?.map((item: Row) => item.order_id) ?? [], createdAt: row.created_at });
const asTask = (row: Row): StaffDemoData['followUpTasks'][number] => ({ id: row.id, leadId: row.lead_id, ownerSellerId: row.owner_seller_id, description: row.description, dueAt: row.due_at, status: row.status, attempts: row.attempts ?? 0, lastOutcome: row.last_outcome ?? undefined });
const asApproval = (row: Row): StaffDemoData['approvals'][number] => ({ id: row.id, sellerId: row.seller_id, leadId: row.lead_id ?? undefined, vehicleId: row.vehicle_id ?? undefined, type: row.approval_type, requestedValue: Number(row.requested_value), reason: row.reason, status: row.status, createdAt: row.created_at, expiresAt: row.expires_at, decisionReason: row.decision_reason ?? undefined });
const failure = (error: unknown): never => { if (error instanceof ApiError) throw Object.assign(new Error(error.message), { code: error.status === 404 ? 'NOT_FOUND' : error.status === 403 ? 'FORBIDDEN' : error.status === 409 ? 'CONFLICT' : error.status === 400 ? 'VALIDATION' : 'TEMPORARY', fields: error.fields, retryable: error.status >= 500 }); throw error; };
const run = async <T>(fn: () => Promise<T>): Promise<T> => { try { return await fn(); } catch (error) { return failure(error); } };

export const createApiStaffServices = (language: 'vi' | 'en', userRole: UserRole): StaffServices => ({
  language, role: userRole,
  customers: {
    list: async (filters = {}) => run(async () => mapCustomerListResponse(await api<{ data: (Row & { id: string })[]; page: number; pageSize: number; total: number }>(buildCustomerListPath(filters)))),
    byId: async (id) => run(async () => {
      try { return mapCustomerDetail(await api<Row & { id: string }>(`/admin/customers/${encodeURIComponent(id)}`)); }
      catch (error) { if (error instanceof ApiError && error.status === 404) return null; throw error; }
    }),
  },
  inventory: {
    listPage: async (filters: InventoryFilters = {}) => run(async (): Promise<InventoryPageResult> => { const query = new URLSearchParams(); if (filters.status) query.set('status', filters.status); if (filters.category) query.set('category', filters.category); if (filters.query) query.set('q', filters.query.slice(0,80)); query.set('page', String(filters.page ?? 1)); query.set('pageSize', String(filters.pageSize ?? 20)); const result = await api<{ data: Row[]; page: number; pageSize: number; total: number }>(`/inventory?${query}`); return { ...result, data: result.data.map(vehicle) }; }),
    list: async (filters: InventoryFilters = {}) => (await run(async () => { const query = new URLSearchParams(); if (filters.status) query.set('status', filters.status); if (filters.category) query.set('category', filters.category); if (filters.query) query.set('q', filters.query.slice(0,80)); query.set('page', String(filters.page ?? 1)); query.set('pageSize', String(filters.pageSize ?? 20)); return api<{ data: Row[] }>(`/inventory?${query}`); })).data.map(vehicle),
    byVin: async (vin) => run(async () => { try { return vehicle(await api<Row>(`/inventory/vin/${encodeURIComponent(vin)}`)); } catch (error) { if (error instanceof ApiError && error.status === 404) return null; throw error; } }),
    create: async (input) => run(async () => {
      let variantId = input.variantId;
      if (!variantId) {
        const detail = await api<Row>(`/admin/products/${encodeURIComponent(input.modelId)}`);
        const targetColor = input.color.trim().toLowerCase();
        const variant = detail.product_variants?.find((item: Row) => String(item.color ?? '').trim().toLowerCase() === targetColor);
        if (!variant) throw new Error('Product variant not found');
        variantId = variant.id;
      }
      return vehicle(await api<Row>('/admin/inventory', { method: 'POST', body: JSON.stringify({ variantId, vin: input.vinNumber }) }));
    }),
    update: async (id, patch) => run(async () => {
      const update: Row = {};
      if (patch.vinNumber) update.vin = patch.vinNumber;
      if (patch.variantId) {
        update.variantId = patch.variantId;
      } else if (patch.modelId && patch.color) {
        const detail = await api<Row>(`/admin/products/${encodeURIComponent(patch.modelId)}`);
        const targetColor = patch.color.trim().toLowerCase();
        const v = detail.product_variants?.find((item: Row) => String(item.color ?? '').trim().toLowerCase() === targetColor);
        if (!v) throw new Error('Product variant not found');
        update.variantId = v.id;
      }
      return vehicle(await api<Row>(`/admin/inventory/${id}`, { method: 'PATCH', body: JSON.stringify(update) }));
    }),
    deactivate: async (id) => run(async () => { await api(`/admin/inventory/${id}`, { method: 'DELETE' }); }),
  },
  holds: {
    list: async (filters = {}) => run(async () => {
      const query = new URLSearchParams();
      query.set('status', filters.status ?? 'ACTIVE');
      if (filters.sellerId) query.set('sellerId', filters.sellerId);
      const rows = await list(`/staff/holds?${query}`);
      return rows
        .map((r) => ({ id:r.id, vehicleId:r.vehicle_id, sellerId:r.holder_id, customerName:r.customer_name ?? r.reason ?? '', customerPhone:r.customer_phone ?? '', status:r.status, createdAt:r.created_at, expiresAt:r.expires_at, releasedAt:r.released_at, depositAmount:Number(r.deposit_amount ?? 2_000_000), depositReceivedAt:r.deposit_received_at ?? undefined, sellerName:r.seller?.full_name ?? '', vehicleModel:r.vehicle?.product_variants?.product_models?.name ?? '', vinNumber:r.vehicle?.vin ?? '', color:r.vehicle?.product_variants?.color ?? '' }))
        .filter((h) => !filters.sellerId || h.sellerId === filters.sellerId);
    }),
    byVehicle: async (id) => run(async () => (await list('/staff/holds?status=ACTIVE')).map((r) => ({ id:r.id, vehicleId:r.vehicle_id, sellerId:r.holder_id, customerName:r.customer_name ?? r.reason ?? '', customerPhone:r.customer_phone ?? '', status:r.status, createdAt:r.created_at, expiresAt:r.expires_at, depositAmount:Number(r.deposit_amount ?? 2_000_000) })).find((h) => h.vehicleId === id) ?? null),
    byId: async (id) => run(async () => { try { const r = await api<Row>(`/staff/holds/${encodeURIComponent(id)}`); return { id:r.id, vehicleId:r.vehicle_id, sellerId:r.holder_id, customerName:r.customer_name ?? '', customerPhone:r.customer_phone ?? '', status:r.status, createdAt:r.created_at, expiresAt:r.expires_at, releasedAt:r.released_at, depositAmount:Number(r.deposit_amount ?? 2_000_000), depositReceivedAt:r.deposit_received_at ?? undefined, sellerName:r.seller?.full_name ?? '', sellerPhone:r.seller?.phone ?? '', vehicleModel:r.vehicle?.product_variants?.product_models?.name ?? '', vinNumber:r.vehicle?.vin ?? '', color:r.vehicle?.product_variants?.color ?? '' }; } catch (error) { if (error instanceof ApiError && error.status === 404) return null; throw error; } }),
    create: async (input: HoldInput) => run(async () => { const row = await api<Row>(`/staff/vehicles/${input.vehicleId}/holds`, { method:'POST', body:JSON.stringify({ customerName:input.customerName, customerPhone:input.customerPhone, ...(input.durationHours !== undefined ? { durationHours: input.durationHours } : {}), reason:input.note }) }); return { id:row.id, vehicleId:row.vehicle_id, sellerId:row.holder_id, customerName:row.customer_name ?? input.customerName, customerPhone:row.customer_phone ?? input.customerPhone, status:row.status, createdAt:row.created_at, expiresAt:row.expires_at, depositAmount:Number(row.deposit_amount ?? 2_000_000) }; }),
    extend: async (id, additionalHours = 24) => run(async () => { const r = await api<Row>(`/staff/holds/${encodeURIComponent(id)}/extend`, { method:'PATCH', body:JSON.stringify({ additionalHours }) }); return { id:r.id, vehicleId:r.vehicle_id, sellerId:r.holder_id, customerName:r.customer_name ?? '', customerPhone:r.customer_phone ?? '', status:r.status, createdAt:r.created_at, expiresAt:r.expires_at, depositAmount:Number(r.deposit_amount ?? 2_000_000) }; }),
    convertToOrder: async (id, input = {}) => run(async () => order(await api<Row>(`/staff/holds/${encodeURIComponent(id)}/convert-to-order`, { method:'POST', body:JSON.stringify(input) }))),
    release: async (id) => run(async () => { await api(`/staff/holds/${id}`, { method:'DELETE' }); }),
  },
  crm: {
    leads: {
      list: async (filters: LeadFilters = {}) => run(async () => {
        const query = new URLSearchParams();
        if (filters.query) query.set('q', filters.query.slice(0, 80));
        if (filters.status) query.set('status', filters.status);
        const rows = (await list(`/staff/leads?${query}`)).map(asLead);
        return rows.filter((r) => !filters.ownerSellerId || r.ownerSellerId === filters.ownerSellerId);
      }),
      byId: async (id) => run(async () => { try { return asLead(await api<Row>(`/staff/leads/${id}`)); } catch (error) { if (error instanceof ApiError && error.status === 404) return null; throw error; } }),
      reassign: async (id, ownerSellerId) => run(async () => asLead(await api<Row>(`/staff/leads/${id}/owner`, { method:'PATCH', body:JSON.stringify({ ownerSellerId }) }))),
    },
    tasks: {
      list: async (filters: TaskFilters = {}) => run(async () => (await list('/staff/tasks')).map(asTask).filter((t) => (!filters.ownerId || t.ownerSellerId === filters.ownerId) && (!filters.status || t.status === filters.status) && (!filters.dueBefore || t.dueAt <= filters.dueBefore))),
      recordOutcome: async (id, outcome, note, callbackAt) => run(async () => asTask(await api<Row>(`/staff/tasks/${id}/outcome`, { method:'PATCH', body:JSON.stringify({ outcome, note, callbackAt }) }))),
    },
  },
  orders: {
    list: async (filters: OrderFilters = {}) => run(async () => {
      const q = filters.query?.trim().toLowerCase() ?? '';
      return (await list('/staff/orders'))
        .map(order)
        .filter((o) => (!filters.status || o.status === filters.status) && (!q || [o.orderCode, o.userName, o.userPhone, o.vinNumber ?? '', o.vehicleModelName].some((v) => v.toLowerCase().includes(q))));
    }),
    byId: async (id) => run(async () => { try { return order(await api<Row>(`/staff/orders/${id}`)); } catch (error) { if (error instanceof ApiError && error.status === 404) return null; throw error; } }),
    updateStatus: async (id, status, reason) => run(async () => order(await api<Row>(`/staff/orders/${id}/status`, { method:'PATCH', body:JSON.stringify({ status, reason }) }))),
    scheduleAppointment: async (id, startsAt) => run(async () => order(await api<Row>(`/staff/orders/${encodeURIComponent(id)}/appointment`, { method:'PUT', body:JSON.stringify({ startsAt }) }))),
    recordBalancePayment: async (id, idempotencyKey) => run(async () => order(await api<Row>(`/staff/orders/${id}/balance-payment`, { method:'POST', headers:{ 'Idempotency-Key':idempotencyKey }, body:'{}' }))),
    cancelOrRefundDemo: async (id, input) => run(async () => order(await api<Row>(`/staff/orders/${id}/status`, { method:'PATCH', body:JSON.stringify({ status:'CANCELLED', reason:input.reason }) }))),
    requestDepositRefund: async (id, reason) => run(async () => api<{ id: string; status: string }>(`/staff/orders/${encodeURIComponent(id)}/refund-requests`, { method:'POST', body:JSON.stringify({ reason }) })),
  },
  products: {
    list: async (query = '') => run(async () => { if (userRole === 'ADMIN') return (await api<Row[]>(`/admin/products${query?`?q=${encodeURIComponent(query)}`:''}`)).map(model); const result=await api<{data:Row[]}>(`/catalog/models${query?`?q=${encodeURIComponent(query)}`:''}`); return result.data.map(model); }),
    incomplete: async (query = '') => run(async () => (await api<Row[]>(`/admin/products/incomplete${query ? `?q=${encodeURIComponent(query)}` : ''}`)).map((row) => ({ ...model(row), missingSpecs: row.missingSpecs ?? [], missingSpecsCount: Number(row.missingSpecsCount ?? row.missingSpecs?.length ?? 0) } as IncompleteProduct))),
    byId: async (id) => run(async () => { try { return model(await api<Row>(`/admin/products/${id}`)); } catch (error) { if (error instanceof ApiError && error.status === 404) return null; throw error; } }),
    update: async (id, patch: ProductPatch) => run(async () => model(await api<Row>(`/admin/products/${id}`, { method:'PATCH', body:JSON.stringify(patch) }))),
    uploadImages: async (id, files) => run(async () => {
      const body = new FormData();
      files.forEach((file) => body.append('files', file));
      return api<ProductImageUploadResult>(`/admin/products/${id}/images`, { method: 'POST', body });
    }),
    deleteImage: async (id, imageId) => run(async () => api<{ deleted: boolean }>(`/admin/products/${encodeURIComponent(id)}/images/${encodeURIComponent(imageId)}`, { method: 'DELETE' })),
  },
  staff: {
    list: async () => run(async () => (await api<Row[]>('/admin/staff')).map((r) => ({ account:account(r), status:r.status === 'ACTIVE'?'ACTIVE':'INACTIVE', assignedLeadIds:Array.isArray(r.assigned_lead_ids) ? r.assigned_lead_ids : [] }))),
    create: async (input) => run(async () => { const r = await api<Row>('/admin/staff', { method:'POST', body:JSON.stringify(input) }); return { account:account(r), status:'ACTIVE', assignedLeadIds:[] }; }),
    update: async (id, patch) => run(async () => { const r = await api<Row>(`/admin/staff/${id}`, { method:'PATCH', body:JSON.stringify(patch) }); return { account:account(r), status:'ACTIVE', assignedLeadIds:[] }; }),
    deactivateWithHandover: async (id, input: StaffHandoverInput) => run(async () => { const r = await api<Row>(`/admin/staff/${encodeURIComponent(id)}/deactivate`, { method:'POST', body:JSON.stringify({ replacementSellerId:input.replacementSellerId }) }); return { account:account(r), status:'INACTIVE', assignedLeadIds:[] }; }),
  },
  approvals: {
    list: async (status) => run(async () => (await list('/staff/approvals')).map(asApproval).filter((a) => !status || a.status === status)),
    create: async (input: ApprovalInput) => run(async () => asApproval(await api<Row>('/staff/approvals', { method:'POST', body:JSON.stringify(input) }))),
    decide: async (id, decision, reason) => run(async () => asApproval(await api<Row>(`/staff/approvals/${id}`, { method:'PATCH', body:JSON.stringify({ decision, reason }) }))),
  },
  activity: { list: async (_filters: ActivityFilters = {}) => run(async () => (await list('/admin/audit')).map((r) => ({ id:r.id, actorId:r.actor_id, action:r.action, entityType:r.entity, entityId:r.entity_id ?? '', occurredAt:r.created_at, summary:r.action }))) },
  settings: {
    read: async () => run(async () => { const rows = await api<Row[]>('/admin/settings'); const values = Object.fromEntries(rows.map((r) => [r.key, Number(r.value)])); return { avgGasPricePerLiter:values.avg_gas_price_per_liter ?? 23500, minDepositAmount:values.min_deposit_amount ?? 2000000, reservationHoldHours:values.seller_hold_hours ?? 48, checkoutHoldMinutes:values.checkout_hold_minutes ?? 30 } as SystemConfig; }),
    update: async (patch: SettingsPatch) => run(async () => { const body = { ...patch }; await api('/admin/settings', { method:'PATCH', body:JSON.stringify(body) }); const rows=await api<Row[]>('/admin/settings'); const v=Object.fromEntries(rows.map((r)=>[r.key,Number(r.value)])); return { avgGasPricePerLiter:v.avg_gas_price_per_liter, minDepositAmount:v.min_deposit_amount, reservationHoldHours:v.seller_hold_hours, checkoutHoldMinutes:v.checkout_hold_minutes } as SystemConfig; }),
  },
});
