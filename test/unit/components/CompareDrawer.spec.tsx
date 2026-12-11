import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { CompareDrawer } from '../../../src/features/catalog/components/CompareDrawer';
import type { MotorbikeModel } from '../../../src/types';

describe('CompareDrawer', () => {
  const vision = {
    id: 'm-1',
    name: 'Honda Vision 2025',
    brand: 'Honda',
    category: 'SCOOTER',
    basePrice: 33_000_000,
    specs: { engineCc: 110, seatHeightMm: 761, curbWeightKg: 96, fuelConsumptionL100km: 1.85 },
  } as unknown as MotorbikeModel;

  const janus = {
    id: 'm-2',
    name: 'Yamaha Janus 2025',
    brand: 'Yamaha',
    category: 'SCOOTER',
    basePrice: 31_000_000,
    specs: { engineCc: 125, seatHeightMm: 769, curbWeightKg: 99, fuelConsumptionL100km: 1.87 },
  } as unknown as MotorbikeModel;

  it('returns null when no models are selected', () => {
    // Arrange & Act
    const { container } = render(
      <MemoryRouter>
        <CompareDrawer models={[]} language="vi" onRemove={jest.fn()} onClear={jest.fn()} />
      </MemoryRouter>,
    );

    // Assert
    expect(container.firstChild).toBeNull();
  });

  it('disables side-by-side compare when only 1 model is selected and supports remove/clear', async () => {
    // Arrange
    const onRemove = jest.fn();
    const onClear = jest.fn();
    const user = userEvent.setup();

    // Act
    render(
      <MemoryRouter>
        <CompareDrawer models={[vision]} language="vi" onRemove={onRemove} onClear={onClear} />
      </MemoryRouter>,
    );

    // Assert
    expect(screen.getByRole('button', { name: 'So sánh đối đầu' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Bỏ Honda Vision 2025' }));
    expect(onRemove).toHaveBeenCalledWith('m-1');
    await user.click(screen.getByRole('button', { name: 'Xóa hết' }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('opens side-by-side comparison modal for 2 models and updates on-the-road province', async () => {
    // Arrange
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <CompareDrawer models={[vision, janus]} language="vi" onRemove={jest.fn()} onClear={jest.fn()} />
      </MemoryRouter>,
    );

    // Act
    await user.click(screen.getByRole('button', { name: 'So sánh đối đầu' }));

    // Assert
    expect(screen.getByText('Giá niêm yết')).toBeInTheDocument();
    expect(screen.getByText('761 mm')).toBeInTheDocument();
    expect(screen.getByText('769 mm')).toBeInTheDocument();
  });

  it('renders English comparison modal with unverified fallback for missing specs', async () => {
    // Arrange
    const sparse = { id: 'm-3', name: 'VinFast Klara', nameEn: 'VinFast Klara EV', brand: 'VinFast', category: 'ELECTRIC', basePrice: 35_000_000, specs: {} } as unknown as MotorbikeModel;
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <CompareDrawer models={[vision, sparse]} language="en" onRemove={jest.fn()} onClear={jest.fn()} />
      </MemoryRouter>,
    );

    // Act
    await user.click(screen.getByRole('button', { name: 'Compare side-by-side' }));

    // Assert
    expect(screen.getByText('Listed price')).toBeInTheDocument();
    expect(screen.getAllByText('Unverified data').length).toBeGreaterThan(0);
  });
});
