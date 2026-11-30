import { MotorbikeModel, SystemConfig } from '../types';

export const DEFAULT_SYSTEM_CONFIG: SystemConfig = {
  avgGasPricePerLiter: 23500,
  minDepositAmount: 2000000,
  reservationHoldHours: 4
};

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
  const isMajorCity = province.includes('Hồ Chí Minh') || province.includes('Hà Nội');
  
  // Registration Fee (Lệ phí trước bạ): 5% for major cities, 2% for provinces
  const regPercentage = isMajorCity ? 0.05 : 0.02;
  const registrationFee = Math.round(basePrice * regPercentage);

  // License plate fee
  let licensePlateFee = 500000;
  if (isMajorCity) {
    if (basePrice > 40000000) {
      licensePlateFee = 2000000;
    } else if (basePrice >= 15000000) {
      licensePlateFee = 1000000;
    } else {
      licensePlateFee = 500000;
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

  const litersPerMonth = (estimatedKmPerMonth / 100) * model.specs.fuelConsumptionL100km;
  const monthlyGasCost = Math.round(litersPerMonth * config.avgGasPricePerLiter);
  const monthlyMaintenanceCost = 120000; // Oil, tires, regular checkup

  return {
    monthlyGasCost,
    monthlyMaintenanceCost,
    totalMonthlyCost: monthlyGasCost + monthlyMaintenanceCost
  };
}

export { formatVnd } from './formatters';
