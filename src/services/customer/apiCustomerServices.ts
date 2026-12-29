import type { CustomerServices, CatalogFilters, CartItem, CheckoutRequest, ServiceFailure } from './contracts';
import type { MotorbikeModel, OrderBooking, ProductVariant, VehicleReview, UserAccount } from '../../types';
import { api, authApi, ApiError, readSession } from '../apiClient';

type Row = Record<string, any>;
const variantsByModel = new Map<string, ProductVariant[]>();
const catalogCache = new Map<string, { data: MotorbikeModel[]; expiresAt: number }>();
let favoritesRequest: Promise<string[]> | undefined;
let favoritesSession: string | undefined;
const CATALOG_CACHE_MS = 30_000;
const modelFrom = (row: Row): MotorbikeModel => {
  const images: string[] = (row.images ?? []).map((image: Row) => image.source_url).filter(Boolean);
  const stock = row.availability ?? { available: 0, reserved: 0 };
  const variants: ProductVariant[] = (row.variants ?? []).map((variant: Row) => ({ id: variant.id, color: String(variant.color ?? '').trim(), available: Number(variant.available ?? variant.availability?.available ?? 0) })).filter((variant: ProductVariant) => variant.color && variant.available > 0);
  if (Array.isArray(row.variants)) variantsByModel.set(row.id, variants);
  return { id: row.id, name: row.name, nameEn: row.name_en ?? undefined, brand: row.brand, category: row.category, categoryEn: row.category_en ?? undefined, basePrice: Number(row.base_price), image: images[0] ?? '', images, specs: row.specs ?? {}, highlightReason: row.highlight_reason ?? undefined, highlightReasonEn: row.highlight_reason_en ?? undefined, description: row.description ?? '', descriptionEn: row.description_en ?? undefined, isActive: row.is_active, stockAvailable: Number(stock.available ?? 0), stockReserved: Number(stock.reserved ?? 0), year: row.model_year, rating: Number(row.rating ?? 0), reviewsCount: row.reviews_count ?? 0, isNewArrival: row.is_new_arrival, isBestSeller: row.is_best_seller, variants };
};
const orderFrom = (row: Row): OrderBooking => {
  const item = row.order_items?.[0] ?? {};
  const snapshot = row.checkout_snapshot ?? {};
  const variant = item.variant_snapshot ?? {};
  const relatedModel = item.product ?? item.product_models ?? item.vehicle?.product_variants?.product_models ?? {};
  const model = Array.isArray(relatedModel) ? relatedModel[0] ?? {} : relatedModel;
  const fees = item.fees_snapshot ?? {};
  const productImages = model.product_images ?? [];
  const appointment = (row.appointments ?? []).find((entry: Row) => entry.status === 'SCHEDULED');
  const holdExpiry = row.order_items?.[0]?.vehicle?.vehicle_holds?.find((hold: Row) => hold.status === 'ACTIVE')?.expires_at;
  const latestRefund = Array.isArray(row.deposit_refund_requests) && row.deposit_refund_requests.length
    ? [...row.deposit_refund_requests].sort((a: Row, b: Row) => String(b.created_at).localeCompare(String(a.created_at)))[0]
    : undefined;
  return { id: row.id, orderCode: row.order_code, userId: row.buyer_id, userName: snapshot.fullName ?? '', userPhone: snapshot.phone ?? '', userCccd: snapshot.identityNumber ? `••••••${String(snapshot.identityNumber).slice(-4)}` : '', province: snapshot.province ?? '', deliveryAddress: snapshot.deliveryAddress, vehicleModelId: item.product_id ?? model.id ?? item.vehicle?.product_variants?.product_model_id ?? '', vehicleModelName: item.product_name_snapshot ?? model.name ?? '', vehicleImage: productImages[0]?.source_url ?? '', color: String(variant.color ?? item.vehicle?.product_variants?.color ?? '').trim(), vinNumber: item.vehicle?.vin ?? undefined, status: row.status, deliveryMethod: snapshot.deliveryMethod ?? 'STORE', paperworkPackage: snapshot.paperworkPackage ?? 'FULL', basePrice: Number(item.base_price ?? 0), registrationFee: Number(fees.registration ?? 0), licensePlateFee: Number(fees.licensePlate ?? 0), insuranceFee: Number(fees.insurance ?? 0), deliveryFee: Number(fees.delivery ?? 0), serviceFee: Number(fees.service ?? 0), totalPrice: Number(row.total_amount ?? item.total_amount ?? 0), depositAmount: Number(row.deposit_amount ?? 0), remainingBalance: Math.max(0, Number(row.total_amount ?? item.total_amount ?? 0) - Number(row.deposit_amount ?? 0)), createdAt: row.created_at, appointmentDate: appointment?.starts_at, holdExpiresAt: holdExpiry, reviewSubmitted: Array.isArray(row.reviews) && row.reviews.length > 0, refundRequest: latestRefund ? { id: latestRefund.id, status: latestRefund.status, reason: latestRefund.reason, failureReason: latestRefund.failure_reason ?? null, createdAt: latestRefund.created_at } : undefined };
};
const mapFailure = (error: unknown): never => {
  if (error && typeof error === 'object' && 'code' in error && ['VALIDATION', 'NOT_FOUND', 'UNAVAILABLE', 'TEMPORARY'].includes(String((error as { code: string }).code))) throw error;
  if (error instanceof ApiError) {
    const code = error.status === 404 ? 'NOT_FOUND' : error.status === 409 ? 'UNAVAILABLE' : error.status === 422 || error.status === 400 ? 'VALIDATION' : error.status === 403 ? 'UNAVAILABLE' : 'TEMPORARY';
    const failure: ServiceFailure = code === 'VALIDATION' ? { code, message: error.message, fieldErrors: error.fields } : { code, message: error.message, retryable: code === 'TEMPORARY' };
    throw failure;
  }
  throw { code: 'TEMPORARY', message: error instanceof Error ? error.message : 'Service unavailable', retryable: true } satisfies ServiceFailure;
};
const call = async <T>(promise: Promise<T>): Promise<T> => { try { return await promise; } catch (error) { return mapFailure(error); } };

export const createApiCustomerServices = (language: CustomerServices['language']): CustomerServices => ({
  language,
  catalog: {
    checkoutConfig: async () => call(api<{ depositAmount: number; checkoutHoldMinutes: number }>('/catalog/models/checkout-config')),
    list: async (filters: CatalogFilters = {}) => call((async () => {
      const query = new URLSearchParams();
      if (filters.query) query.set('q', filters.query);
      if (filters.brand) query.set('brand', filters.brand);
      if (filters.category) query.set('category', filters.category);
      if (filters.minListedPrice) query.set('minPrice', String(filters.minListedPrice));
      if (filters.maxListedPrice) query.set('maxPrice', String(filters.maxListedPrice));
      const pageSize = Math.min(filters.pageSize ?? 100, 100);
      query.set('pageSize', String(pageSize));

      const cacheKey = query.toString();
      const cached = catalogCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) return cached.data;

      const getPage = (page: number) => {
        const pageQuery = new URLSearchParams(query);
        pageQuery.set('page', String(page));
        return api<{ data: Row[]; total?: number }>(`/catalog/models?${pageQuery}`);
      };
      const firstPage = await getPage(1);
      const pageCount = filters.pageSize !== undefined || firstPage.total === undefined
        ? 1
        : Math.ceil(firstPage.total / pageSize);
      const remainingPages = await Promise.all(
        Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) => getPage(index + 2)),
      );
      const rows = [firstPage, ...remainingPages].flatMap((page) => page.data);

      const models = rows.map(modelFrom);
      catalogCache.set(cacheKey, { data: models, expiresAt: Date.now() + CATALOG_CACHE_MS });
      return models;
    })()),
    byId: async (id) => call((async () => { try { return modelFrom(await api<Row>(`/catalog/models/${id}`)); } catch (error) { if (error instanceof ApiError && error.status === 404) return null; throw error; } })()),
  },
  favorites: {
    list: () => {
      const session = readSession();
      if (!session?.access_token) return Promise.resolve([]);
      if (favoritesSession !== session.refresh_token) {
        favoritesSession = session.refresh_token;
        favoritesRequest = undefined;
      }
      favoritesRequest ??= call(api<string[]>('/customer/favorites')).catch((error) => {
        favoritesRequest = undefined;
        throw error;
      });
      return favoritesRequest;
    },
    set: async (id, saved) => {
      await call(api(saved ? `/customer/favorites/${id}` : `/customer/favorites/${id}`, { method: saved ? 'PUT' : 'DELETE' }).then(() => undefined));
      favoritesRequest = undefined;
    },
  },
  cart: {
    list: async () => call((async () => (await api<Row[]>('/customer/cart')).map((row) => ({ modelId: row.product_model_id, variantId: row.variant_id, color: String(row.product_variants?.color ?? '').trim() })))()),
    upsert: async (item: CartItem) => call((async () => {
      const variant = variantsByModel.get(item.modelId)?.find((candidate) => candidate.id === item.variantId);
      if (!variant || variant.available <= 0) throw { code: 'UNAVAILABLE', message: 'This color is not available', retryable: false } satisfies ServiceFailure;
      await api(`/customer/cart/${item.modelId}`, { method: 'PUT', body: JSON.stringify({ variantId: item.variantId }) });
    })()),
    remove: (id) => call(api(`/customer/cart/${id}`, { method: 'DELETE' }).then(() => undefined)),
  },
  checkout: {
    submit: async (request: CheckoutRequest) => call((async () => {
      if (!request.variantId) throw { code: 'UNAVAILABLE', message: 'No available color is selected', retryable: false } satisfies ServiceFailure;
      const keyName = `revhub.checkout.${request.modelId}.${request.variantId}`;
      const payload = {
        variantId: request.variantId,
        fullName: request.userName,
        phone: request.userPhone,
        identityNumber: request.userCccd,
        province: request.province,
        deliveryAddress: request.deliveryAddress,
        deliveryMethod: request.deliveryMethod,
        paperworkPackage: request.paperworkPackage,
      };
      const fp = JSON.stringify(payload);
      let idempotencyKey = '';
      try {
        const raw = sessionStorage.getItem(keyName);
        if (raw) {
          const parsed = JSON.parse(raw) as { key?: string; fp?: string };
          if (parsed.key && parsed.fp === fp) idempotencyKey = parsed.key;
        }
      } catch {
      }
      if (!idempotencyKey) {
        idempotencyKey = crypto.randomUUID();
        sessionStorage.setItem(keyName, JSON.stringify({ key: idempotencyKey, fp }));
      }
      let result: Row;
      try {
        result = await api<Row>('/customer/orders', { method: 'POST', headers: { 'Idempotency-Key': idempotencyKey }, body: JSON.stringify(payload) });
      } catch (error) {
        if (error instanceof ApiError && error.status >= 400) sessionStorage.removeItem(keyName);
        throw error;
      }
      sessionStorage.removeItem(keyName);
      let order: OrderBooking;
      try {
        order = orderFrom(await api<Row>(`/customer/orders/${result.id}`));
      } catch {
        order = {
          id: String(result.id),
          orderCode: String(result.order_code ?? ''),
          userId: String(result.buyer_id ?? ''),
          userName: request.userName,
          userPhone: request.userPhone,
          userCccd: `••••••${String(request.userCccd).slice(-4)}`,
          province: request.province,
          deliveryAddress: request.deliveryAddress,
          vehicleModelId: request.modelId,
          vehicleModelName: '',
          vehicleImage: '',
          color: '',
          status: (result.status as OrderBooking['status']) ?? 'PENDING',
          deliveryMethod: request.deliveryMethod,
          paperworkPackage: request.paperworkPackage,
          basePrice: 0,
          registrationFee: 0,
          licensePlateFee: 0,
          insuranceFee: 0,
          deliveryFee: 0,
          serviceFee: 0,
          totalPrice: Number(result.total_amount ?? 0),
          depositAmount: Number(result.deposit_amount ?? 0),
          remainingBalance: Math.max(0, Number(result.total_amount ?? 0) - Number(result.deposit_amount ?? 0)),
          createdAt: String(result.created_at ?? new Date().toISOString()),
        };
      }
      return { order, paymentUrl: result.paymentUrl, paymentMode: result.paymentMode };
    })()),
  },
  payments: {
    completeLocalDemo: async (orderId, result) => call(api(`/payments/orders/${orderId}/local-result?result=${result}`, { method: 'POST' }).then(() => undefined)),
    verifyCheckoutSession: async (orderId, sessionId) => call((async () => {
      const query = sessionId ? `?session_id=${encodeURIComponent(sessionId)}` : '';
      return api<{ status: OrderBooking['status']; settled: boolean; paymentStatus?: string }>(`/payments/orders/${orderId}/verify${query}`, { method: 'POST' });
    })()),
  },
  orders: {
    list: async () => call((async () => {
      const all: OrderBooking[] = [];
      const pageSize = 50;
      for (let page = 1; page <= 20; page += 1) {
        const res = await api<{ data: Row[]; total?: number }>(`/customer/orders?page=${page}&pageSize=${pageSize}`);
        const mapped = res.data.map(orderFrom);
        all.push(...mapped);
        if (mapped.length < pageSize || (typeof res.total === 'number' && all.length >= res.total)) break;
      }
      return all;
    })()),
    byId: async (id) => call((async () => { try { return orderFrom(await api<Row>(`/customer/orders/${id}`)); } catch (error) { if (error instanceof ApiError && error.status === 404) return null; throw error; } })()),
    cancelPendingPayment: async (id) => call(api(`/customer/orders/${id}/payment/cancel`, { method: 'PATCH' }).then(() => undefined)),
    resumePayment: async (id) => call((async () => { const res = await api<{ url?: string; mode?: 'stripe' | 'local'; settled?: boolean }>(`/payments/orders/${id}/session`, { method: 'POST' }); return { paymentUrl: res.url, paymentMode: res.mode, settled: res.settled }; })()),
    scheduleAppointment: async (id, startsAt) => call((async () => { await api(`/customer/orders/${id}/appointment`, { method: 'PUT', body: JSON.stringify({ startsAt }) }); return orderFrom(await api<Row>(`/customer/orders/${id}`)); })()),
  },
  reviews: {
    byModel: async (id) => call((async () => (await api<Row[]>(`/catalog/models/${id}/reviews`)).map((review) => ({ id: review.id, modelId: review.product_model_id ?? id, userName: review.user_name ?? 'Khách hàng RevHub', avatar: '', ratingFuel: Number(review.rating_fuel), ratingComfort: Number(review.rating_comfort), comment: review.comment, date: review.created_at, lang: review.language } satisfies VehicleReview)))()),
    submit: (review, orderId) => call(api('/customer/reviews', { method: 'POST', body: JSON.stringify({ productModelId: review.modelId, orderId, ratingFuel: review.ratingFuel, ratingComfort: review.ratingComfort, comment: review.comment, language: review.lang ?? language }) }).then(() => undefined)),
  },
  account: {
    current: async () => call((async () => { try { const user = await authApi.current(); return { id: user.id, email: user.email, name: user.full_name, role: user.role === 'CUSTOMER' ? 'CUST' : user.role === 'SELLER' ? 'SALE' : 'ADMIN', phone: user.phone } as UserAccount; } catch (error) { if (error instanceof ApiError && error.status === 401) return null; throw error; } })()),
    switchDemoAccount: async () => { throw { code: 'UNAVAILABLE', message: 'Demo account switching has been removed', retryable: false } satisfies ServiceFailure; },
    signOut: async () => { await authApi.signOut(); },
  },
});
