import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { CompareDrawer } from '../../src/features/catalog/components/CompareDrawer';
import { MotorbikeCard } from '../../src/features/catalog/components/MotorbikeCard';
import type { MotorbikeModel } from '../../src/types';

const mockCustomerServices = {
  language: 'vi' as const,
  favorites: {
    list: jest.fn().mockResolvedValue([]),
    set: jest.fn().mockResolvedValue(undefined),
  },
};

jest.mock('../../src/services/customer/useCustomerServices', () => ({
  useCustomerServices: () => mockCustomerServices,
}));

const MODELS: MotorbikeModel[] = [
  {
    id: 'm-vision',
    name: 'Honda Vision 2025',
    brand: 'Honda',
    category: 'SCOOTER',
    basePrice: 33_000_000,
    rating: 4.8,
    reviewCount: 25,
    image: '',
    specs: { engineCc: 110, seatHeightMm: 761, curbWeightKg: 96, fuelConsumptionL100km: 1.85 },
  } as unknown as MotorbikeModel,
  {
    id: 'm-ab160',
    name: 'Honda Air Blade 160',
    brand: 'Honda',
    category: 'SCOOTER',
    basePrice: 56_000_000,
    rating: 4.9,
    reviewCount: 40,
    image: '',
    specs: { engineCc: 160, seatHeightMm: 775, curbWeightKg: 114, fuelConsumptionL100km: 2.3 },
  } as unknown as MotorbikeModel,
];

function CatalogCompareHarness() {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const toggleCompare = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : prev.length < 3 ? [...prev, id] : prev));
  const comparedModels = MODELS.filter((m) => selectedIds.includes(m.id));

  return (
    <MemoryRouter>
      <div>
        {MODELS.map((model) => (
          <MotorbikeCard
            key={model.id}
            model={model}
            onSelect={() => undefined}
            compared={selectedIds.includes(model.id)}
            onToggleCompare={() => toggleCompare(model.id)}
          />
        ))}
        <CompareDrawer
          models={comparedModels}
          language="vi"
          onRemove={(id) => setSelectedIds((prev) => prev.filter((item) => item !== id))}
          onClear={() => setSelectedIds([])}
        />
      </div>
    </MemoryRouter>
  );
}

describe('Frontend Integration: Catalog Selection & Side-by-Side Compare Workflow', () => {
  it('selects two motorbikes from cards, opens CompareDrawer modal, and verifies on-the-road comparison', async () => {
    // Arrange
    const user = userEvent.setup();
    render(<CatalogCompareHarness />);

    // Act: select first bike
    const compareButtons = screen.getAllByRole('button', { name: 'So sánh' });
    await user.click(compareButtons[0]);
    expect(screen.getByText('So sánh (1/3)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'So sánh đối đầu' })).toBeDisabled();

    // Act: select second bike & open modal
    await user.click(screen.getByRole('button', { name: 'So sánh' }));
    expect(screen.getByText('So sánh (2/3)')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'So sánh đối đầu' }));

    // Assert: comparison table displays specs for both models
    const table = screen.getByRole('table');
    expect(within(table).getByText('110 cc')).toBeInTheDocument();
    expect(within(table).getByText('160 cc')).toBeInTheDocument();
    expect(within(table).getByText('761 mm')).toBeInTheDocument();
    expect(within(table).getByText('775 mm')).toBeInTheDocument();
  });
});
