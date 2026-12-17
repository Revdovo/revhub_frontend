import {
  formatDateTime,
  formatOrderStatus,
  formatProvince,
  formatVehicleColor,
  formatVnd,
} from '../../../src/utils/formatters';
import type { OrderBooking } from '../../../src/types';

describe('formatters utilities', () => {
  describe('formatVehicleColor', () => {
    it.each([
      ['BLACK', 'vi', 'Đen'],
      ['BLACK', 'en', 'Black'],
      ['Xanh Đen Nhám', 'en', 'Matte blue-black'],
      ['Custom Gold', 'vi', 'Custom Gold'],
    ] as const)('formats %s (%s) -> %s', (color, lang, expected) => {
      expect(formatVehicleColor(color, lang)).toBe(expected);
    });
  });

  describe('formatVnd', () => {
    it('formats VND currency in Vietnamese locale', () => {
      const text = formatVnd(36_800_000, 'vi');
      expect(text).toContain('36.800.000');
    });

    it('formats VND currency in English locale', () => {
      const text = formatVnd(36_800_000, 'en');
      expect(text).toContain('36,800,000');
    });
  });

  describe('formatDateTime', () => {
    it('formats dd/mm/yyyy HH:mm local pattern', () => {
      const out = formatDateTime('15/06/2026 14:30', 'en');
      expect(out).toContain('2026');
    });

    it('formats ISO datetime strings', () => {
      const out = formatDateTime('2026-06-15T10:00:00Z', 'vi');
      expect(out).toContain('2026');
    });

    it('returns raw string for invalid date input', () => {
      expect(formatDateTime('not-a-date', 'vi')).toBe('not-a-date');
    });
  });

  describe('formatOrderStatus', () => {
    const statuses: OrderBooking['status'][] = [
      'PENDING',
      'DEPOSITED',
      'DOCS_PROCESSING',
      'READY_FOR_HANDOVER',
      'COMPLETED',
      'CANCELLED',
    ];

    it('formats all statuses in Vietnamese', () => {
      const labels = statuses.map((s) => formatOrderStatus(s, 'vi'));
      expect(labels).toEqual([
        'Chờ xác nhận',
        'Đã xác nhận cọc',
        'Đang làm giấy tờ',
        'Sẵn sàng bàn giao',
        'Hoàn tất',
        'Đã hủy',
      ]);
    });

    it('formats all statuses in English', () => {
      const labels = statuses.map((s) => formatOrderStatus(s, 'en'));
      expect(labels).toEqual([
        'Pending',
        'Deposit confirmed',
        'Paperwork in progress',
        'Ready for pickup',
        'Completed',
        'Cancelled',
      ]);
    });
  });

  describe('formatProvince', () => {
    it('maps HCM and Hanoi to English names when language is en and preserves vi', () => {
      expect(formatProvince('TP. Hồ Chí Minh', 'en')).toBe('Ho Chi Minh City');
      expect(formatProvince('Hà Nội', 'en')).toBe('Hanoi');
      expect(formatProvince('TP. Hồ Chí Minh', 'vi')).toBe('TP. Hồ Chí Minh');
      expect(formatProvince('Đà Nẵng', 'en')).toBe('Đà Nẵng');
    });
  });
});
