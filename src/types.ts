export type UserRole = 'CUST' | 'SALE' | 'ADMIN' | 'GUEST';
export type AppLanguage = 'vi' | 'en';
export type AppDeviceMode = 'mobile_frame' | 'responsive' | 'admin_portal';
export type ActiveModal = 'login' | null;

export type CategoryType = 'SCOOTER' | 'UNDERBONE' | 'MANUAL' | 'ELECTRIC';
export type BrandType = 'Honda' | 'Yamaha' | 'Suzuki' | 'Vespa' | 'VinFast';

export interface UserAccount {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  phone: string;
  avatar?: string;
  department?: string;
}

export type SpecWeightOption = number | { variant?: string; kg: number };
export type SpecMmOption = number | { variant?: string; mm: number };
export interface SpecDimensionOption {
  variant?: string;
  lengthMm: number;
  widthMm: number;
  heightMm: number;
}

export interface VehicleSpecs {
  engineCc?: number;
  seatHeightMm?: number; // Chiều cao yên (mm)
  seatHeightOptionsMm?: SpecMmOption[];
  wetWeightKg?: number; // Trọng lượng ướt (kg)
  wetWeightOptionsKg?: SpecWeightOption[];
  curbWeightKg?: number; // Khối lượng bản thân theo thông số hãng (kg)
  curbWeightOptionsKg?: SpecWeightOption[];
  bodyWeightWithoutBatteryKg?: number;
  bodyWeightWithOneBatteryKg?: number;
  bodyWeightWithThreeBatteriesKg?: number;
  lengthMm?: number;
  widthMm?: number;
  heightMm?: number;
  heightOptionsMm?: SpecMmOption[];
  dimensionOptionsMm?: SpecDimensionOption[];
  wheelbaseMm?: number;
  groundClearanceMm?: number;
  groundClearanceOptionsMm?: SpecMmOption[];
  frontTire?: string;
  rearTire?: string;
  fuelConsumptionL100km?: number; // Mức tiêu thụ nhiên liệu (L/100km)
  brakeType?: 'CBS' | 'ABS 1 kênh' | 'ABS 2 kênh' | 'Phanh đĩa' | string;
  trunkVolumeL?: number; // Dung tích cốp
  fuelTankL?: number;
  maxPower?: string;
  sourceName?: string;
  sourceUrl?: string;
  specsCheckedAt?: string;
  physicalSpecsSourceName?: string;
  physicalSpecsSourceUrl?: string;
}

export interface MotorbikeModel {
  id: string;
  name: string;
  nameEn?: string;
  brand: BrandType;
  category: CategoryType;
  categoryEn?: string;
  basePrice: number;
  image: string;
  images: string[];
  specs: VehicleSpecs;
  highlightReason?: string;
  highlightReasonEn?: string;
  description: string;
  descriptionEn?: string;
  isActive: boolean;
  stockAvailable: number;
  stockReserved: number;
  year: number;
  rating: number;
  reviewsCount: number;
  isNewArrival?: boolean;
  isBestSeller?: boolean;
  variants?: ProductVariant[];
  imageItems?: Array<{ id: string; url: string }>;
}

export interface ProductVariant {
  id: string;
  color: string;
  available: number;
}

export interface IndividualVehicle {
  id: string;
  modelId: string;
  modelName: string;
  vinNumber: string;
  color: string;
  status: 'AVAILABLE' | 'RESERVED' | 'SOLD';
  activeHoldId?: string;
  heldByUser?: string;
  heldCustomerPhone?: string;
  holdDepositReceivedAt?: string;
  heldExpiresAt?: string; // ISO string
}

export interface OrderBooking {
  id: string;
  orderCode: string;
  userId: string;
  userName: string;
  userPhone: string;
  userCccd: string;
  province: string;
  deliveryAddress?: string;
  vehicleModelId: string;
  vehicleModelName: string;
  vehicleImage: string;
  color: string;
  vinNumber?: string;
  status: 'PENDING' | 'DEPOSITED' | 'DOCS_PROCESSING' | 'READY_FOR_HANDOVER' | 'COMPLETED' | 'CANCELLED';
  deliveryMethod: 'STORE' | 'HOME';
  paperworkPackage: 'SELF' | 'FULL';
  basePrice: number;
  registrationFee: number;
  licensePlateFee: number;
  insuranceFee: number;
  deliveryFee: number;
  serviceFee: number;
  totalPrice: number;
  depositAmount: number;
  createdAt: string;
    appointmentDate?: string;
    remainingBalance?: number;
    holdExpiresAt?: string;
  reviewSubmitted?: boolean;
  refundRequest?: {
    id: string;
    status: 'PENDING' | 'PROCESSING' | 'REFUNDED' | 'REJECTED' | 'FAILED';
    reason: string;
    failureReason?: string | null;
    createdAt: string;
  };
}

export interface VehicleReview {
  id: string;
  modelId: string;
  userName: string;
  avatar: string;
  ratingFuel: number;
  ratingComfort: number;
  comment: string;
  date: string;
  lang?: AppLanguage;
}

export interface CrmTask {
  id: string;
  customerName: string;
  phone: string;
  taskType: 'MAINTENANCE_OIL' | 'FOLLOW_UP_LEAD' | 'HANDOVER_REMINDER';
  description: string;
  dueDate: string;
  status: 'PENDING' | 'COMPLETED' | 'NO_ANSWER';
}

export interface SystemConfig {
  avgGasPricePerLiter: number; // e.g. 23500 VND/L
  minDepositAmount: number; // e.g. 2000000 VND
  reservationHoldHours: number; // e.g. 48 hours
  checkoutHoldMinutes?: number; // e.g. 15-30 minutes
}

export type HoldStatus = 'ACTIVE' | 'EXPIRED' | 'RELEASED' | 'CONVERTED';
export type LeadStatus = 'ACTIVE' | 'INVALID_PHONE' | 'LOST_CUSTOMER';
export type FollowUpOutcome = 'CONTACTED' | 'CALL_BACK' | 'NO_ANSWER' | 'INVALID_PHONE' | 'LOST_CUSTOMER';
export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED' | 'CANCELLED';
export type StaffStatus = 'ACTIVE' | 'HANDOVER_REQUIRED' | 'INACTIVE';

export interface InventoryHold {
  id: string;
  vehicleId: string;
  sellerId: string;
  customerName: string;
  customerPhone: string;
  status: HoldStatus;
  createdAt: string;
  expiresAt: string;
  releasedAt?: string;
  sellerName?: string;
  sellerPhone?: string;
  vehicleModel?: string;
  vinNumber?: string;
  color?: string;
  depositAmount?: number;
  depositReceivedAt?: string;
}

export interface CrmLead {
  id: string;
  name: string;
  phone: string;
  ownerSellerId?: string;
  status: LeadStatus;
  notes?: string;
  relatedOrderIds: string[];
  createdAt: string;
}

export interface FollowUpTask {
  id: string;
  leadId: string;
  ownerSellerId: string;
  description: string;
  dueAt: string;
  status: 'PENDING' | 'COMPLETED';
  attempts: number;
  lastOutcome?: FollowUpOutcome;
}

export interface ExceptionRequest {
  id: string;
  sellerId: string;
  leadId?: string;
  vehicleId?: string;
  type: 'DISCOUNT' | 'HOLD_EXTENSION';
  requestedValue: number;
  reason: string;
  status: ApprovalStatus;
  createdAt: string;
  expiresAt: string;
  decisionReason?: string;
}

export interface StaffAccount {
  account: UserAccount;
  status: StaffStatus;
  assignedLeadIds: string[];
}

export interface ActivityEvent {
  id: string;
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  occurredAt: string;
  summary: string;
  beforeValue?: string;
  afterValue?: string;
}

export interface StaffDemoData {
  leads: CrmLead[];
  followUpTasks: FollowUpTask[];
  holds: InventoryHold[];
  staffAccounts: StaffAccount[];
  approvals: ExceptionRequest[];
  activity: ActivityEvent[];
}

