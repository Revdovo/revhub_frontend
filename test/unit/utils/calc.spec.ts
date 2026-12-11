import { calculateMonthlyTco, calculateOnTheRoadPrice, DEFAULT_SYSTEM_CONFIG } from '../../../src/utils/calc';
import type { MotorbikeModel } from '../../../src/types';

describe('Pricing & TCO Calculations (calc.ts)', () => {
  describe('calculateOnTheRoadPrice', () => {
    it('calculates Region I (TP. Hồ Chí Minh / Hà Nội) with 5% registration fee and tiered plate fees', () => {
      // Arrange & Act: > 40M -> 2M plate fee
      const highTier = calculateOnTheRoadPrice(50_000_000, 'TP. Hồ Chí Minh', 'FULL');
      // 15M..40M -> 1M plate fee
      const midTier = calculateOnTheRoadPrice(30_000_000, 'Hà Nội', 'SELF');
      // < 15M -> 500k plate fee
      const lowTier = calculateOnTheRoadPrice(14_000_000, 'TP. Hồ Chí Minh', 'SELF');

      // Assert
      expect(highTier).toEqual({
        basePrice: 50_000_000,
        registrationFee: 2_500_000,
        licensePlateFee: 2_000_000,
        insuranceFee: 66_000,
        serviceFee: 1_500_000,
        totalPrice: 56_066_000,
      });
      expect(midTier.licensePlateFee).toBe(1_000_000);
      expect(midTier.serviceFee).toBe(0);
      expect(lowTier.licensePlateFee).toBe(500_000);
    });

    it('calculates provincial rates (2% registration fee, 500k plate fee)', () => {
      // Arrange & Act
      const res = calculateOnTheRoadPrice(40_000_000, 'Đà Nẵng', 'SELF');

      // Assert
      expect(res.registrationFee).toBe(800_000);
      expect(res.licensePlateFee).toBe(500_000);
      expect(res.totalPrice).toBe(41_366_000);
    });
  });

  describe('calculateMonthlyTco', () => {
    const baseModel = {
      id: 'm-1',
      name: 'Honda Vision',
      brand: 'Honda',
      category: 'SCOOTER',
      basePrice: 33_000_000,
      specs: { fuelConsumptionL100km: 1.85 },
    } as unknown as MotorbikeModel;

    it('computes petrol monthly fuel and maintenance costs', () => {
      // Arrange & Act
      const tco = calculateMonthlyTco(baseModel, DEFAULT_SYSTEM_CONFIG, 600);

      // Assert: 6 * 1.85 * 23500 = 260850
      expect(tco.monthlyGasCost).toBe(260_850);
      expect(tco.monthlyMaintenanceCost).toBe(120_000);
      expect(tco.totalMonthlyCost).toBe(380_850);
    });

    it('returns fixed lower charging and maintenance estimates for ELECTRIC models', () => {
      // Arrange
      const evModel = { ...baseModel, category: 'ELECTRIC' } as MotorbikeModel;

      // Act
      const tco = calculateMonthlyTco(evModel);

      // Assert
      expect(tco).toEqual({
        monthlyGasCost: 50_000,
        monthlyMaintenanceCost: 80_000,
        totalMonthlyCost: 130_000,
      });
    });
  });
});
