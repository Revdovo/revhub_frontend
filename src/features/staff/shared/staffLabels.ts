import type {
  ActivityEvent,
  CrmLead,
  ExceptionRequest,
  FollowUpTask,
  IndividualVehicle,
  InventoryHold,
  MotorbikeModel,
  OrderBooking,
  StaffAccount,
} from '../../../types';

export type StaffRow =
  | IndividualVehicle
  | OrderBooking
  | MotorbikeModel
  | CrmLead
  | FollowUpTask
  | InventoryHold
  | ActivityEvent
  | StaffAccount
  | ExceptionRequest;

export interface StaffActionField {
  key: string;
  label: string;
  type?: 'text' | 'email' | 'tel' | 'number' | 'datetime-local' | 'textarea' | 'select' | 'confirm';
  options?: Array<{ value: string; label: string }>;
  required?: boolean;
  value?: string;
  maxLength?: number;
  pattern?: string;
  helper?: string;
}

export interface StaffActionForm {
  title: string;
  description?: string;
  submitLabel: string;
  fields: StaffActionField[];
  onSubmit: (values: Record<string, string>) => Promise<void>;
  danger?: boolean;
}

export const PANEL_STYLE =
  'rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900';

export const STATUS_LABELS: Record<string, { en: string; vi: string }> = {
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

export const getStatusName = (status: string, en: boolean) =>
  STATUS_LABELS[status]?.[en ? 'en' : 'vi'] ?? status;

export const getActivityLabel = (action: string, en: boolean) => {
  const labels: Record<string, [string, string]> = {
    VEHICLE_HELD: ['Đã giữ xe', 'Vehicle held'],
    VEHICLE_HOLD_RELEASED: ['Đã nhả xe', 'Vehicle hold released'],
    ORDER_CANCELLED_DEMO: ['Đã hủy đơn hàng', 'Order cancelled'],
    PRODUCT_UPDATED: ['Đã cập nhật sản phẩm', 'Product updated'],
    INVENTORY_CREATED: ['Đã thêm VIN', 'VIN added'],
    INVENTORY_UPDATED: ['Đã cập nhật VIN', 'VIN updated'],
    INVENTORY_REMOVED: ['Đã gỡ VIN', 'VIN removed'],
    VEHICLE_CREATED: ['Đã thêm VIN', 'VIN added'],
    VEHICLE_UPDATED: ['Đã cập nhật VIN', 'VIN updated'],
    VEHICLE_DEACTIVATED: ['Đã gỡ VIN', 'VIN removed'],
    TASK_OUTCOME_RECORDED: ['Đã ghi nhận chăm sóc', 'Follow-up recorded'],
    APPROVAL_DECIDED: ['Đã xử lý yêu cầu duyệt', 'Approval decided'],
    SETTING_UPDATED: ['Đã cập nhật cấu hình', 'Settings updated'],
    CHATBOT_SETTINGS_UPDATED: ['Đã cập nhật cấu hình AI', 'Chatbot settings updated'],
    TEST_RIDE_REQUEST_UPDATED: ['Đã cập nhật yêu cầu lái thử', 'Test ride updated'],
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

export const getStaffFailureText = (cause: unknown, en: boolean, fallback: string) => {
  const code =
    typeof cause === 'object' && cause !== null && 'code' in cause
      ? String((cause as { code: unknown }).code)
      : '';
  const rawMessage =
    cause instanceof Error
      ? cause.message
      : typeof cause === 'object' && cause !== null && 'message' in cause && typeof (cause as { message: unknown }).message === 'string'
        ? (cause as { message: string }).message
        : '';

  const trimmed = rawMessage.trim();
  const isGeneric =
    !trimmed ||
    /^Request failed \(\d+\)$/i.test(trimmed) ||
    ['Bad Request', 'Conflict', 'Forbidden', 'Not Found', 'Internal server error'].includes(trimmed);

  if (!isGeneric) return trimmed;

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
      'Dịch vụ hiện không khả dụng.',
      'The service is currently unavailable.',
    ],
    TEMPORARY: [
      'Đã xảy ra lỗi tạm thời. Hãy thử lại.',
      'A temporary error occurred. Try again.',
    ],
  };

  if (messages[code]) return messages[code][en ? 1 : 0];
  return fallback;
};
