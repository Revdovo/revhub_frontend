import type { AppLanguage, OrderBooking } from '../types';
export const formatVehicleColor = (value: string, language: AppLanguage) => {
  const colors: Record<string, [string, string]> = {
    BLACK: ['Đen', 'Black'], WHITE: ['Trắng', 'White'], RED: ['Đỏ', 'Red'], BLUE: ['Xanh', 'Blue'],
    'Đen': ['Đen', 'Black'], 'Trắng': ['Trắng', 'White'], 'Đỏ': ['Đỏ', 'Red'], 'Xanh': ['Xanh', 'Blue'],
    'Bạc': ['Bạc', 'Silver'], 'Xám': ['Xám', 'Gray'],
    'Xanh Đen Nhám': ['Xanh đen nhám', 'Matte blue-black'], 'Xanh Đen': ['Xanh đen', 'Blue-black'],
  };
  return colors[value]?.[language === 'en' ? 1 : 0] ?? value;
};
export const formatVnd = (amount: number, language: AppLanguage = 'vi') => new Intl.NumberFormat(language === 'en' ? 'en-US' : 'vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(amount);
export const formatDateTime = (value: string, language: AppLanguage = 'vi') => {
  const local = value.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s*[·,]?\s*(\d{2}):(\d{2}))?$/);
  const date = local ? new Date(Number(local[3]), Number(local[2]) - 1, Number(local[1]), Number(local[4] ?? 0), Number(local[5] ?? 0)) : new Date(value);
  if (Number.isNaN(date.valueOf())) return value;
  return new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'vi-VN', { dateStyle: 'medium', ...(local?.[4] || !local ? { timeStyle: 'short' as const } : {}) }).format(date);
};
export const formatOrderStatus = (status: OrderBooking['status'], language: AppLanguage) => {
  const en: Record<OrderBooking['status'], string> = { PENDING: 'Pending', DEPOSITED: 'Deposit confirmed', DOCS_PROCESSING: 'Paperwork in progress', READY_FOR_HANDOVER: 'Ready for pickup', COMPLETED: 'Completed', CANCELLED: 'Cancelled' };
  const vi: Record<OrderBooking['status'], string> = { PENDING: 'Chờ xác nhận', DEPOSITED: 'Đã xác nhận cọc', DOCS_PROCESSING: 'Đang làm giấy tờ', READY_FOR_HANDOVER: 'Sẵn sàng bàn giao', COMPLETED: 'Hoàn tất', CANCELLED: 'Đã hủy' };
  return (language === 'en' ? en : vi)[status];
};
export const formatProvince = (province: string, language: AppLanguage) => {
  if (language !== 'en') return province;
  if (province === 'TP. Hồ Chí Minh' || province === 'Ho Chi Minh City') return 'Ho Chi Minh City';
  if (province === 'Hà Nội' || province === 'Hanoi') return 'Hanoi';
  return province;
};
