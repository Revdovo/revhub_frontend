import {
  DEFAULT_SYSTEM_CONFIG,
  calculateMonthlyTco,
  calculateOnTheRoadPrice,
  isHighRegistrationFeeArea,
  isMajorCityProvince,
} from '../../../src/utils/calc';
import type { MotorbikeModel } from '../../../src/types';

const makeModel = (overrides: Partial<MotorbikeModel> = {}): MotorbikeModel => ({
  id: 'm1',
  name: 'Honda Vision',
  brand: 'Honda',
  category: 'SCOOTER',
  basePrice: 36_800_000,
  image: '/img/vision.png',
  images: ['/img/vision.png'],
  isActive: true,
  stockAvailable: 2,
  stockReserved: 0,
  year: 2026,
  rating: 4.5,
  reviewsCount: 10,
  description: 'Xe tay ga',
  specs: { fuelConsumptionL100km: 1.85 },
  ...overrides,
});

describe('calc utilities', () => {
  describe('isMajorCityProvince', () => {
    it.each([
      ['TP. Hồ Chí Minh', true],
      ['Ho Chi Minh City', true],
      ['HCM', true],
      ['Hà Nội', true],
      ['HN', true],
      ['Đà Nẵng', false],
      ['Bình Dương', false],
    ])('detects %s as major city = %s', (province, expected) => {
      // Arrange & Act
      const actual = isMajorCityProvince(province);
      // Assert
      expect(actual).toBe(expected);
    });
  });

  describe('isHighRegistrationFeeArea', () => {
    it.each([
      ['Đà Nẵng', true],
      ['Hải Phòng', true],
      ['Cần Thơ', true],
      ['Huế', true],
      ['TP. Thủ Dầu Một', true],
      ['Bình Dương', false],
      ['Tỉnh/thành khác', false],
    ])('detects %s as 5%% registration area = %s', (province, expected) => {
      expect(isHighRegistrationFeeArea(province)).toBe(expected);
    });
  });

  describe('calculateOnTheRoadPrice', () => {
    it('applies 5% registration and 4M plate fee for Zone I > 40M', () => {
      const res = calculateOnTheRoadPrice(50_000_000, 'TP. Hồ Chí Minh', 'FULL');
      expect(res).toEqual({
        basePrice: 50_000_000,
        registrationFee: 2_500_000,
        licensePlateFee: 4_000_000,
        insuranceFee: 66_000,
        serviceFee: 1_500_000,
        totalPrice: 58_066_000,
      });
    });

    it('applies 2M plate fee for Zone I between 15M and 40M', () => {
      const res = calculateOnTheRoadPrice(30_000_000, 'Hà Nội', 'FULL');
      expect(res.registrationFee).toBe(1_500_000);
      expect(res.licensePlateFee).toBe(2_000_000);
      expect(res.totalPrice).toBe(35_066_000);
    });

    it('applies 1M plate fee for Zone I <= 15M', () => {
      const res = calculateOnTheRoadPrice(14_000_000, 'HCM', 'SELF');
      expect(res.licensePlateFee).toBe(1_000_000);
      expect(res.serviceFee).toBe(0);
      expect(res.totalPrice).toBe(15_766_000);
    });

    it('applies 5% registration and 150k Zone II plate fee for centrally-governed cities outside Zone I', () => {
      const res = calculateOnTheRoadPrice(45_000_000, 'Cần Thơ', 'FULL');
      expect(res.registrationFee).toBe(2_250_000);
      expect(res.licensePlateFee).toBe(150_000);
      expect(res.totalPrice).toBe(48_966_000);
    });

    it('applies 2% registration and 150k Zone II plate fee for rural/other provinces', () => {
      const res = calculateOnTheRoadPrice(45_000_000, 'Bình Dương', 'FULL');
      expect(res.registrationFee).toBe(900_000);
      expect(res.licensePlateFee).toBe(150_000);
      expect(res.totalPrice).toBe(47_616_000);
    });

    it('uses defaults (TP. Hồ Chí Minh, FULL) when optional params omitted', () => {
      const res = calculateOnTheRoadPrice(20_000_000);
      expect(res.registrationFee).toBe(1_000_000);
      expect(res.licensePlateFee).toBe(2_000_000);
      expect(res.serviceFee).toBe(1_500_000);
    });

    it('sets serviceFee to 0 when paperworkPackage is SELF', () => {
      const res = calculateOnTheRoadPrice(20_000_000, 'Đà Nẵng', 'SELF');
      expect(res.registrationFee).toBe(1_000_000);
      expect(res.licensePlateFee).toBe(150_000);
      expect(res.serviceFee).toBe(0);
      expect(res.totalPrice).toBe(21_216_000);
    });
  });

  describe('calculateMonthlyTco', () => {
    it('returns fixed charging and maintenance cost for ELECTRIC models', () => {
      const electric = makeModel({ category: 'ELECTRIC', specs: {} });
      const res = calculateMonthlyTco(electric);
      expect(res).toEqual({
        monthlyGasCost: 50_000,
        monthlyMaintenanceCost: 80_000,
        totalMonthlyCost: 130_000,
      });
    });

    it('calculates fuel cost from fuelConsumptionL100km and default 600km/month', () => {
      const scooter = makeModel({ specs: { fuelConsumptionL100km: 2.0 } });
      const res = calculateMonthlyTco(scooter, DEFAULT_SYSTEM_CONFIG);
      expect(res.monthlyGasCost).toBe(Math.round(12 * 23_500));
      expect(res.monthlyMaintenanceCost).toBe(120_000);
      expect(res.totalMonthlyCost).toBe(res.monthlyGasCost + 120_000);
    });

    it('scales fuel cost with custom estimatedKmPerMonth and gas price', () => {
      const scooter = makeModel({ specs: { fuelConsumptionL100km: 2.5 } });
      const res = calculateMonthlyTco(scooter, { ...DEFAULT_SYSTEM_CONFIG, avgGasPricePerLiter: 25_000 }, 1000);
      expect(res.monthlyGasCost).toBe(625_000);
      expect(res.totalMonthlyCost).toBe(745_000);
    });

    it('handles missing fuelConsumptionL100km gracefully as 0', () => {
      const manual = makeModel({ category: 'MANUAL', specs: {} });
      const res = calculateMonthlyTco(manual);
      expect(res.monthlyGasCost).toBe(0);
      expect(res.totalMonthlyCost).toBe(120_000);
    });
  });
});


