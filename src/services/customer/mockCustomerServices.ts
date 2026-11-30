import type { CustomerServices, MockCustomerStore, CatalogFilters, CheckoutRequest, ServiceFailure } from './contracts';

const fail = (code: 'NOT_FOUND' | 'UNAVAILABLE' | 'TEMPORARY', message: string): ServiceFailure => ({ code, message, retryable: code === 'TEMPORARY' });
const asyncCall = async <T>(work: () => T): Promise<T> => { await Promise.resolve(); return work(); };

export const createMockCustomerServices = (store: MockCustomerStore, language: CustomerServices['language']): CustomerServices => ({
  language,
  catalog: {
    checkoutConfig: () => asyncCall(() => ({ depositAmount: 2_000_000, checkoutHoldMinutes: 30 })),
    list: (filters: CatalogFilters = {}) => asyncCall(() => store.readCatalog().filter((item) => item.isActive && (!filters.query || `${item.name} ${item.nameEn ?? ''} ${item.brand}`.toLowerCase().includes(filters.query.toLowerCase())) && (!filters.category || item.category === filters.category) && (!filters.brand || item.brand === filters.brand) && (!filters.maxListedPrice || item.basePrice <= filters.maxListedPrice)).slice(0, filters.pageSize)),
    byId: (id) => asyncCall(() => store.readCatalog().find((item) => item.id === id && item.isActive) ?? null)
  },
  favorites: { list: () => asyncCall(() => store.readFavorites()), set: (id, saved) => asyncCall(() => store.writeFavorite(id, saved)) },
  cart: { list: () => asyncCall(() => store.readCart()), upsert: (item) => asyncCall(() => store.upsertCartItem(item)), remove: (id) => asyncCall(() => store.removeCartItem(id)) },
  checkout: { submit: (request: CheckoutRequest) => asyncCall(() => {
    const model = store.readCatalog().find((item) => item.id === request.modelId && item.isActive);
    if (!model) throw fail('NOT_FOUND', 'Product not found');
    const trackedVehicles = store.readInventory().filter((vehicle) => vehicle.modelId === model.id);
    const available = trackedVehicles.length ? trackedVehicles.some((vehicle) => vehicle.status === 'AVAILABLE') : model.stockAvailable > 0;
    if (!available || model.stockAvailable <= 0) throw fail('UNAVAILABLE', 'Product unavailable');
    return { order: store.createOrder(request) };
  }) },
  payments: { completeLocalDemo: async () => undefined },
  orders: { list: () => asyncCall(() => store.readOrders()), byId: (id) => asyncCall(() => store.readOrders().find((item) => item.id === id) ?? null), cancelPendingPayment: () => asyncCall(() => undefined), scheduleAppointment: (id, startsAt) => asyncCall(() => { const order = store.readOrders().find((item) => item.id === id); if (!order) throw fail('NOT_FOUND', 'Order not found'); return { ...order, appointmentDate: startsAt }; }) },
  reviews: { byModel: (id) => asyncCall(() => store.readReviews().filter((review) => review.modelId === id)), submit: (review, orderId) => asyncCall(() => store.writeReview(review, orderId)) },
  account: { current: () => asyncCall(() => store.readCurrentUser()), switchDemoAccount: (id) => asyncCall(() => store.switchDemoAccount(id)), signOut: () => asyncCall(() => store.signOut()) }
});
