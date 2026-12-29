import type { IndividualVehicle, MotorbikeModel, OrderBooking, StaffDemoData, SystemConfig, UserAccount, UserRole } from '../../types';
import type { AdminCustomerDetail, AdminCustomerPageResult, CustomerPageFilters } from './adminCustomers';

export type StaffServiceFailure =
  | { code: 'VALIDATION'; message: string; fieldErrors: Record<string, string> }
  | { code: 'NOT_FOUND' | 'FORBIDDEN' | 'CONFLICT' | 'UNAVAILABLE' | 'TEMPORARY'; message: string; retryable: boolean };

export interface InventoryFilters { query?: string; status?: IndividualVehicle['status']; category?: MotorbikeModel['category']; page?: number; pageSize?: number }
export interface InventoryPageResult { data: IndividualVehicle[]; page: number; pageSize: number; total: number }
export interface LeadFilters { query?: string; status?: StaffDemoData['leads'][number]['status']; ownerSellerId?: string }
export interface TaskFilters { ownerId?: string; dueBefore?: string; status?: 'PENDING' | 'COMPLETED' }
export interface OrderFilters { assignedSellerId?: string; query?: string; status?: OrderBooking['status'] }
export interface ActivityFilters { actorId?: string; entityType?: string; from?: string; to?: string }
export type { AdminCustomer, AdminCustomerDetail, AdminCustomerOrder, AdminCustomerPageResult, CustomerPageFilters } from './adminCustomers';
export interface HoldInput { vehicleId: string; customerName: string; customerPhone: string; durationHours?: 24 | 48 | 72; note?: string }
export interface ProductPatch extends Partial<Omit<MotorbikeModel, 'id' | 'stockAvailable' | 'stockReserved'>> {}
export type IncompleteProduct = MotorbikeModel & { missingSpecs: string[]; missingSpecsCount: number };
export interface ProductImageUploadResult { images: Array<{ id: string; url: string; sortOrder: number }> }
export interface StaffHandoverInput { replacementSellerId: string; releaseHoldIds: string[] }
export interface ApprovalInput { leadId?: string; vehicleId?: string; type: 'DISCOUNT' | 'HOLD_EXTENSION'; requestedValue: number; reason: string }
export interface SettingsPatch extends Partial<SystemConfig> {}

export interface MockStaffStore {
  readModels(): MotorbikeModel[];
  updateModels(updater: (models: MotorbikeModel[]) => MotorbikeModel[]): void;
  readInventory(): IndividualVehicle[];
  updateInventory(updater: (inventory: IndividualVehicle[]) => IndividualVehicle[]): void;
  readOrders(): OrderBooking[];
  updateOrders(updater: (orders: OrderBooking[]) => OrderBooking[]): void;
  readConfig(): SystemConfig;
  updateConfig(updater: (config: SystemConfig) => SystemConfig): void;
  readStaffData(): StaffDemoData;
  updateStaffData(updater: (data: StaffDemoData) => StaffDemoData): void;
  readCurrentUser(): UserAccount | null;
  readDemoAccounts(): UserAccount[];
}

export interface StaffServices {
  language: 'vi' | 'en';
  role: UserRole;
  customers: {
    list(filters?: CustomerPageFilters): Promise<AdminCustomerPageResult>;
    byId(id: string): Promise<AdminCustomerDetail | null>;
  };
  inventory: {
    list(filters?: InventoryFilters): Promise<IndividualVehicle[]>;
    listPage(filters?: InventoryFilters): Promise<InventoryPageResult>;
    byVin(vin: string): Promise<IndividualVehicle | null>;
    create(input: Omit<IndividualVehicle, 'id'> & { variantId?: string }): Promise<IndividualVehicle>;
    update(vehicleId: string, patch: Partial<IndividualVehicle> & { variantId?: string }): Promise<IndividualVehicle>;
    deactivate(vehicleId: string): Promise<void>;
  };
  holds: {
    list(filters?: { sellerId?: string; status?: StaffDemoData['holds'][number]['status'] }): Promise<StaffDemoData['holds']>;
    byVehicle(vehicleId: string): Promise<StaffDemoData['holds'][number] | null>;
    byId(holdId: string): Promise<StaffDemoData['holds'][number] | null>;
    create(input: HoldInput): Promise<StaffDemoData['holds'][number]>;
    extend(holdId: string, additionalHours?: number): Promise<StaffDemoData['holds'][number]>;
    convertToOrder(holdId: string, input?: { province?: string; paperworkPackage?: 'SELF' | 'FULL'; identityNumber?: string }): Promise<OrderBooking>;
    release(holdId: string): Promise<void>;
  };
  crm: {
    leads: { list(filters?: LeadFilters): Promise<StaffDemoData['leads']>; byId(id: string): Promise<StaffDemoData['leads'][number] | null>; reassign(id: string, ownerSellerId: string): Promise<StaffDemoData['leads'][number]> };
    tasks: { list(filters?: TaskFilters): Promise<StaffDemoData['followUpTasks']>; recordOutcome(taskId: string, outcome: StaffDemoData['followUpTasks'][number]['lastOutcome'], note?: string, callbackAt?: string): Promise<StaffDemoData['followUpTasks'][number]> };
  };
  orders: {
    list(filters?: OrderFilters): Promise<OrderBooking[]>;
    byId(id: string): Promise<OrderBooking | null>;
    updateStatus(id: string, nextStatus: OrderBooking['status'], reason?: string): Promise<OrderBooking>;
    scheduleAppointment(id: string, startsAt: string): Promise<OrderBooking>;
    recordBalancePayment(id: string, idempotencyKey: string): Promise<OrderBooking>;
    cancelOrRefundDemo(id: string, input: { reason: string }): Promise<OrderBooking>;
    requestDepositRefund(id: string, reason: string): Promise<{ id: string; status: string }>;
  };
  products: { list(query?: string): Promise<MotorbikeModel[]>; incomplete(query?: string): Promise<IncompleteProduct[]>; byId(id: string): Promise<MotorbikeModel | null>; update(id: string, patch: ProductPatch): Promise<MotorbikeModel>; uploadImages(id: string, files: File[]): Promise<ProductImageUploadResult>; deleteImage(id: string, imageId: string): Promise<{ deleted: boolean }> };
  staff: {
    list(): Promise<StaffDemoData['staffAccounts']>;
    create(input: { name: string; email: string; phone: string; department?: string }): Promise<StaffDemoData['staffAccounts'][number]>;
    update(id: string, patch: { name?: string; email?: string; phone?: string; department?: string }): Promise<StaffDemoData['staffAccounts'][number]>;
    deactivateWithHandover(id: string, input: StaffHandoverInput): Promise<StaffDemoData['staffAccounts'][number]>;
  };
  approvals: { list(status?: StaffDemoData['approvals'][number]['status']): Promise<StaffDemoData['approvals']>; create(input: ApprovalInput): Promise<StaffDemoData['approvals'][number]>; decide(id: string, decision: 'APPROVED' | 'REJECTED', reason?: string): Promise<StaffDemoData['approvals'][number]> };
  activity: { list(filters?: ActivityFilters): Promise<StaffDemoData['activity']> };
  settings: { read(): Promise<SystemConfig>; update(patch: SettingsPatch): Promise<SystemConfig> };
}
