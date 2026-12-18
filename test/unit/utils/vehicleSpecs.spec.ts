import {
  extractDimensionsSpec,
  extractFuelTankSpec,
  extractGroundClearanceSpec,
  extractSeatHeightSpec,
  extractVerifiedSource,
  extractWeightSpec,
  extractWheelbaseSpec,
  formatCategoryName,
} from '../../../src/utils/vehicleSpecs';

describe('vehicleSpecs utilities', () => {
  describe('formatCategoryName', () => {
    it('returns Vietnamese label by default', () => {
      expect(formatCategoryName('SCOOTER', 'vi')).toBe('Xe tay ga');
      expect(formatCategoryName('ELECTRIC', 'vi')).toBe('Xe điện');
    });

    it('returns English label and prefers categoryEn override when provided', () => {
      expect(formatCategoryName('MANUAL', 'en')).toBe('Manual clutch');
      expect(formatCategoryName('SCOOTER', 'en', 'Urban Scooter')).toBe('Urban Scooter');
    });

    it('returns unknown category string unchanged', () => {
      expect(formatCategoryName('CUSTOM', 'vi')).toBe('CUSTOM');
    });
  });

  describe('extractWeightSpec', () => {
    it('returns null when specs undefined or empty', () => {
      expect(extractWeightSpec(undefined)).toBeNull();
      expect(extractWeightSpec({})).toBeNull();
    });

    it('prioritizes curbWeightOptionsKg with variant labels', () => {
      const res = extractWeightSpec({
        curbWeightOptionsKg: [
          { variant: 'Tiêu chuẩn', kg: 94 },
          { variant: 'Đặc biệt', kg: 95 },
        ],
        curbWeightKg: 96,
      });
      expect(res).toEqual({
        label: 'Tiêu chuẩn: 94 kg; Đặc biệt: 95 kg',
        numeric: 94,
        min: 94,
        max: 95,
      });
    });

    it('falls back to scalar curbWeightKg or wetWeightKg', () => {
      expect(extractWeightSpec({ curbWeightKg: 98 })).toEqual({ label: '98 kg', numeric: 98, min: 98, max: 98 });
      expect(extractWeightSpec({ wetWeightKg: 105 })).toEqual({ label: '105 kg', numeric: 105, min: 105, max: 105 });
    });

    it('supports wetWeightOptionsKg numeric array deduplication', () => {
      const res = extractWeightSpec({ wetWeightOptionsKg: [100, 102, 100] });
      expect(res).toEqual({ label: '100 / 102 kg', numeric: 100, min: 100, max: 102 });
    });

    it('extracts battery weight options in Vietnamese and English', () => {
      const specs = { bodyWeightWithoutBatteryKg: 82, bodyWeightWithOneBatteryKg: 92, bodyWeightWithThreeBatteriesKg: 112 };
      expect(extractWeightSpec(specs, 'vi')?.label).toContain('Chưa kèm pin: 82 kg');
      expect(extractWeightSpec(specs, 'en')?.label).toContain('1 battery: 92 kg');
    });
  });

  describe('extractSeatHeightSpec', () => {
    it('extracts scalar and variant seatHeightMm', () => {
      expect(extractSeatHeightSpec(undefined)).toBeNull();
      expect(extractSeatHeightSpec({ seatHeightMm: 785 })?.label).toBe('785 mm');
      expect(extractSeatHeightSpec({ seatHeightOptionsMm: [{ variant: 'Cao cấp', mm: 770 }] })?.numeric).toBe(770);
    });
  });

  describe('extractDimensionsSpec', () => {
    it('extracts dimensionOptionsMm when present', () => {
      const res = extractDimensionsSpec({
        dimensionOptionsMm: [{ variant: 'Sport', lengthMm: 1925, widthMm: 686, heightMm: 1126 }],
      });
      expect(res).toBe('Sport: 1925 × 686 × 1126 mm');
    });

    it('extracts scalar length x width x height and heightOptionsMm fallback', () => {
      expect(extractDimensionsSpec({ lengthMm: 1871, widthMm: 686, heightMm: 1101 })).toBe('1871 × 686 × 1101 mm');
      expect(extractDimensionsSpec({ lengthMm: 1900, widthMm: 700, heightOptionsMm: [1100, 1120] })).toBe('1900 × 700 × 1100 / 1120 mm');
    });

    it('returns null when required dimensions are missing', () => {
      expect(extractDimensionsSpec({ lengthMm: 1900 })).toBeNull();
    });
  });

  describe('extractWheelbaseSpec & extractGroundClearanceSpec', () => {
    it('extracts wheelbase and ground clearance options', () => {
      expect(extractWheelbaseSpec({ wheelbaseMm: 1255 })?.numeric).toBe(1255);
      expect(extractWheelbaseSpec({})).toBeNull();
      expect(extractGroundClearanceSpec({ groundClearanceMm: 130 })?.label).toBe('130 mm');
      expect(extractGroundClearanceSpec({ groundClearanceOptionsMm: [130, 135] })?.max).toBe(135);
    });
  });

  describe('extractFuelTankSpec & extractVerifiedSource', () => {
    it('excludes fuel tank for ELECTRIC vehicles and extracts for petrol', () => {
      expect(extractFuelTankSpec({ fuelTankL: 4.9 }, 'ELECTRIC')).toBeNull();
      expect(extractFuelTankSpec({ fuelTankL: 4.9 }, 'SCOOTER')?.label).toBe('4.9 L');
    });

    it('sanitizes source URLs to allow http/https only', () => {
      expect(extractVerifiedSource({ sourceName: 'Honda VN', sourceUrl: 'https://honda.com.vn', specsCheckedAt: '2026-05-01' })).toEqual({
        name: 'Honda VN',
        url: 'https://honda.com.vn',
        checkedAt: '2026-05-01',
      });
      expect(extractVerifiedSource({ sourceName: 'Test', sourceUrl: 'javascript:alert(1)' })?.url).toBeUndefined();
      expect(extractVerifiedSource({})).toBeNull();
    });
  });
});
