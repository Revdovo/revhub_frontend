import { MotorbikeModel, SystemConfig } from '../types';

export const DEFAULT_SYSTEM_CONFIG: SystemConfig = {
  avgGasPricePerLiter: 23500,
  minDepositAmount: 2000000,
  reservationHoldHours: 4
};

const normalizeProvinceName = (province: string) =>
  province
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\./g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export function isMajorCityProvince(province: string): boolean {
  const normalized = normalizeProvinceName(province);
  return (
    normalized.includes('ho chi minh') ||
    normalized.includes('hcm') ||
    normalized.includes('ha noi') ||
    normalized === 'hn'
  );
}

/**
 * Khu vực I lệ phí cấp biển số (Thông tư 60/2023/TT-BTC sửa đổi bởi Thông tư 71/2025/TT-BTC):
 * Hà Nội và TP. Hồ Chí Minh.
 */
export const isLicensePlateZoneOne = isMajorCityProvince;

/**
 * Địa bàn áp dụng mức lệ phí trước bạ lần đầu 5% (Nghị định 10/2022/NĐ-CP):
 * Các thành phố trực thuộc trung ương, thành phố thuộc tỉnh và thị xã nơi UBND tỉnh đóng trụ sở.
 */
export function isHighRegistrationFeeArea(province: string): boolean {
  if (isMajorCityProvince(province)) return true;
  const normalized = normalizeProvinceName(province);
  return (
    normalized.includes('da nang') ||
    normalized.includes('hai phong') ||
    normalized.includes('can tho') ||
    normalized.includes('hue') ||
    /\b(tp|thanh pho|thi xa)\b/.test(normalized)
  );
}

/**
 * Calculates total on-the-road price (Giá lăn bánh dự kiến)
 */
export function calculateOnTheRoadPrice(
  basePrice: number,
  province: string = 'TP. Hồ Chí Minh',
  paperworkPackage: 'SELF' | 'FULL' = 'FULL'
): {
  basePrice: number;
  registrationFee: number;
  licensePlateFee: number;
  insuranceFee: number;
  serviceFee: number;
  totalPrice: number;
} {
  const isZoneOne = isLicensePlateZoneOne(province);
  const isHighReg = isHighRegistrationFeeArea(province);

  // Registration Fee (Lệ phí trước bạ): 5% for centrally-governed / provincial cities, 2% for other areas
  const regPercentage = isHighReg ? 0.05 : 0.02;
  const registrationFee = Math.round(basePrice * regPercentage);

  // License plate fee (Thông tư 60/2023/TT-BTC + 71/2025/TT-BTC):
  // Khu vực I: <=15M -> 1M, 15M..40M -> 2M, >40M -> 4M; Khu vực II: 150.000 đ
  let licensePlateFee = 150000;
  if (isZoneOne) {
    if (basePrice > 40000000) {
      licensePlateFee = 4000000;
    } else if (basePrice > 15000000) {
      licensePlateFee = 2000000;
    } else {
      licensePlateFee = 1000000;
    }
  }

  const insuranceFee = 66000; // TNDS compulsory per year
  const serviceFee = paperworkPackage === 'FULL' ? 1500000 : 0;

  const totalPrice = basePrice + registrationFee + licensePlateFee + insuranceFee + serviceFee;

  return {
    basePrice,
    registrationFee,
    licensePlateFee,
    insuranceFee,
    serviceFee,
    totalPrice
  };
}

/**
 * Calculates estimated monthly ownership cost (Chi phí nuôi xe TCO hàng tháng)
 */
export function calculateMonthlyTco(
  model: MotorbikeModel,
  config: SystemConfig = DEFAULT_SYSTEM_CONFIG,
  estimatedKmPerMonth: number = 600
): {
  monthlyGasCost: number;
  monthlyMaintenanceCost: number;
  totalMonthlyCost: number;
} {
  if (model.category === 'ELECTRIC') {
    const monthlyGasCost = 50000; // Electric charging estimate
    const monthlyMaintenanceCost = 80000;
    return {
      monthlyGasCost,
      monthlyMaintenanceCost,
      totalMonthlyCost: monthlyGasCost + monthlyMaintenanceCost
    };
  }

  const litersPerMonth = (estimatedKmPerMonth / 100) * (model.specs.fuelConsumptionL100km ?? 0);
  const monthlyGasCost = Math.round(litersPerMonth * config.avgGasPricePerLiter);
  const monthlyMaintenanceCost = 120000; // Oil, tires, regular checkup

  return {
    monthlyGasCost,
    monthlyMaintenanceCost,
    totalMonthlyCost: monthlyGasCost + monthlyMaintenanceCost
  };
}

export { formatVnd } from './formatters';
