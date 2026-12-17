import type { AppLanguage, BrandType, CategoryType, IndividualVehicle, MotorbikeModel, OrderBooking, UserAccount, VehicleReview } from '../../types';

export interface CartItem { modelId: string; variantId: string; color: string }
export interface CatalogFilters { query?: string; category?: CategoryType; brand?: BrandType; minListedPrice?: number; maxListedPrice?: number; pageSize?: number }
export type ServiceFailure =
  | { code: 'VALIDATION'; message: string; fieldErrors: Record<string, string> }
  | { code: 'NOT_FOUND' | 'UNAVAILABLE' | 'TEMPORARY'; message: string; retryable: boolean };
export interface CheckoutRequest { modelId: string; variantId: string; userName: string; userPhone: string; userCccd: string; province: string; deliveryAddress?: string; deliveryMethod: 'STORE'; paperworkPackage: 'SELF' | 'FULL' }

export interface MockCustomerStore {
  readCatalog(): MotorbikeModel[]; readInventory(): IndividualVehicle[]; readFavorites(): string[]; writeFavorite(id: string, saved: boolean): void;
  readCart(): CartItem[]; upsertCartItem(item: CartItem): void; removeCartItem(id: string): void; readOrders(): OrderBooking[];
  readReviews(): VehicleReview[]; writeReview(review: Omit<VehicleReview, 'id' | 'date'>, orderId?: string): void;
  createOrder(request: CheckoutRequest): OrderBooking; readCurrentUser(): UserAccount | null; switchDemoAccount(id: string): void; signOut(): void;
}
export interface CustomerServices {
  language: AppLanguage;
  catalog: { list(filters?: CatalogFilters): Promise<MotorbikeModel[]>; byId(id: string): Promise<MotorbikeModel | null>; checkoutConfig(): Promise<{ depositAmount: number; checkoutHoldMinutes: number }> };
  favorites: { list(): Promise<string[]>; set(id: string, saved: boolean): Promise<void> };
  cart: { list(): Promise<CartItem[]>; upsert(item: CartItem): Promise<void>; remove(id: string): Promise<void> };
  checkout: { submit(request: CheckoutRequest): Promise<{ order: OrderBooking; paymentUrl?: string; paymentMode?: 'stripe' | 'local' }> };
  payments: {
    completeLocalDemo(orderId: string, result: 'success' | 'cancel'): Promise<void>;
    verifyCheckoutSession(orderId: string, sessionId?: string): Promise<{ status: OrderBooking['status']; settled: boolean; paymentStatus?: string }>;
  };
  orders: { list(): Promise<OrderBooking[]>; byId(id: string): Promise<OrderBooking | null>; cancelPendingPayment(id: string): Promise<void>; resumePayment(id: string): Promise<{ paymentUrl?: string; paymentMode?: 'stripe' | 'local'; settled?: boolean }>; scheduleAppointment(id: string, startsAt: string): Promise<OrderBooking> };
  reviews: { byModel(modelId: string): Promise<VehicleReview[]>; submit(review: Omit<VehicleReview, 'id' | 'date'>, orderId?: string): Promise<void> };
  account: { current(): Promise<UserAccount | null>; switchDemoAccount(id: string): Promise<void>; signOut(): Promise<void> };
}
