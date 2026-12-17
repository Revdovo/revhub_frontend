import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CompareDrawer } from '../../src/features/catalog/components/CompareDrawer';
import type { MotorbikeModel } from '../../src/types';

const sh125: MotorbikeModel = {
  id: 'm1',
  name: 'Honda SH 125i',
  brand: 'Honda',
  category: 'SCOOTER',
  basePrice: 75_000_000,
  rating: 4.9,
  images: [], isActive: true, stockAvailable: 2, stockReserved: 0, year: 2026, reviewsCount: 40,
  image: '/sh.jpg',
  description: 'Tay ga cao cấp',
  specs: { seatHeightMm: 799, curbWeightKg: 133, fuelTankL: 7.8 },
};

const klara: MotorbikeModel = {
  id: 'm2',
  name: 'VinFast Klara S',
  brand: 'VinFast',
  category: 'ELECTRIC',
  basePrice: 35_000_000,
  rating: 4.7,
  images: [], isActive: true, stockAvailable: 2, stockReserved: 0, year: 2026, reviewsCount: 22,
  image: '/klara.jpg',
  description: 'Xe điện đô thị',
  specs: { seatHeightMm: 760, bodyWeightWithOneBatteryKg: 112 },
};

describe('CompareDrawer & On-The-Road Pricing Integration', () => {
  it('computes HCM FULL vs SELF paperwork package totals dynamically inside comparison modal', async () => {
    render(<CompareDrawer models={[sh125, klara]} language="vi" onRemove={jest.fn()} onClear={jest.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /So sánh đối đầu/i }));

    // Default HCM + FULL: SH 75M + 5% (3.75M) + 4M plate + 66k + 1.5M = 84.316.000
    expect(screen.getByText(/84\.316\.000/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Tự đăng ký' }));
    // SELF subtracts 1.5M -> 82.816.000
    expect(screen.getByText(/82\.816\.000/)).toBeInTheDocument();
  });

  it('recomputes registration fee from 5% to 2% when switching from HCM to Bình Dương', async () => {
    render(<CompareDrawer models={[sh125, klara]} language="vi" onRemove={jest.fn()} onClear={jest.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /So sánh đối đầu/i }));

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Tỉnh / Thành đăng ký' }), 'Bình Dương');
    // Bình Dương + FULL: SH 75M + 2% (1.5M) + 150k + 66k + 1.5M = 78.216.000
    expect(screen.getByText(/78\.216\.000/)).toBeInTheDocument();
  });

  it('handles mixed petrol vs electric specs (fuel tank N/A for electric, battery weight label)', async () => {
    render(<CompareDrawer models={[sh125, klara]} language="vi" onRemove={jest.fn()} onClear={jest.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /So sánh đối đầu/i }));

    expect(screen.getByText('7.8 L')).toBeInTheDocument();
    expect(screen.getByText('Kèm 1 pin: 112 kg')).toBeInTheDocument();
  });
});


