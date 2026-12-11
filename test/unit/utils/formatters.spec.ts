import {
  formatDateTime,
  formatOrderStatus,
  formatProvince,
  formatVehicleColor,
  formatVnd,
} from '../../../src/utils/formatters';

describe('Display Formatters (formatters.ts)', () => {
  it('formats vehicle colors in Vietnamese and English with fallback for custom shades', () => {
    // Arrange & Act & Assert
    expect(formatVehicleColor('BLACK', 'vi')).toBe('Đen');
    expect(formatVehicleColor('BLACK', 'en')).toBe('Black');
    expect(formatVehicleColor('Xanh Đen Nhám', 'en')).toBe('Matte blue-black');
    expect(formatVehicleColor('Custom Gold', 'vi')).toBe('Custom Gold');
  });

  it('formats VND amounts and localized order statuses', () => {
    // Arrange & Act & Assert
    expect(formatVnd(35_000_000, 'vi')).toContain('35.000.000');
    expect(formatVnd(35_000_000, 'en')).toContain('35,000,000');
    expect(formatOrderStatus('DEPOSITED', 'vi')).toBe('Đã xác nhận cọc');
    expect(formatOrderStatus('READY_FOR_HANDOVER', 'en')).toBe('Ready for pickup');
  });

  it('formats ISO timestamps, dd/mm/yyyy local dates, and preserves invalid strings', () => {
    // Arrange & Act & Assert
    expect(formatDateTime('2026-05-01T08:30:00Z', 'en')).toContain('2026');
    expect(formatDateTime('15/05/2026 09:30', 'vi')).toContain('2026');
    expect(formatDateTime('not-a-date', 'vi')).toBe('not-a-date');
  });

  it('formats province names for English and Vietnamese locales', () => {
    // Arrange & Act & Assert
    expect(formatProvince('TP. Hồ Chí Minh', 'en')).toBe('Ho Chi Minh City');
    expect(formatProvince('Hà Nội', 'en')).toBe('Hanoi');
    expect(formatProvince('Đà Nẵng', 'en')).toBe('Đà Nẵng');
    expect(formatProvince('TP. Hồ Chí Minh', 'vi')).toBe('TP. Hồ Chí Minh');
  });
});
