import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotorbikeCard } from '../../../src/features/catalog/components/MotorbikeCard';
import type { MotorbikeModel } from '../../../src/types';

const mockUseCustomerServices = jest.fn();
jest.mock('../../../src/services/customer/useCustomerServices', () => ({
  useCustomerServices: () => mockUseCustomerServices(),
}));

describe('MotorbikeCard', () => {
  const model = {
    id: 'm-1',
    name: 'Honda Air Blade 160',
    brand: 'Honda',
    category: 'SCOOTER',
    basePrice: 56_000_000,
    rating: 4.8,
    reviewCount: 12,
    image: 'https://example.com/ab160.jpg',
    specs: { engineCc: 160, fuelConsumptionL100km: 2.3 },
  } as unknown as MotorbikeModel;

  it('renders model metadata, handles selection, compare toggle, and favorite toggle', async () => {
    // Arrange
    const listFavorites = jest.fn().mockResolvedValue([]);
    const setFavorite = jest.fn().mockResolvedValue(undefined);
    const onSelect = jest.fn();
    const onToggleCompare = jest.fn();
    mockUseCustomerServices.mockReturnValue({
      language: 'vi',
      favorites: { list: listFavorites, set: setFavorite },
    });
    const user = userEvent.setup();

    // Act
    render(<MotorbikeCard model={model} onSelect={onSelect} compared={false} onToggleCompare={onToggleCompare} />);

    // Assert
    expect(screen.getByText('Honda Air Blade 160')).toBeInTheDocument();
    expect(screen.getByText('Xe tay ga')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'So sánh' }));
    expect(onToggleCompare).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Lưu yêu thích' }));
    await waitFor(() => expect(setFavorite).toHaveBeenCalledWith('m-1', true));

    await user.click(screen.getByText('Honda Air Blade 160'));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('shows English labels when language is en and handles favorite failure gracefully', async () => {
    // Arrange
    const setFavorite = jest.fn().mockRejectedValue(new Error('network'));
    mockUseCustomerServices.mockReturnValue({
      language: 'en',
      favorites: { list: jest.fn().mockResolvedValue(['m-1']), set: setFavorite },
    });
    const user = userEvent.setup();

    // Act
    render(<MotorbikeCard model={model} onSelect={jest.fn()} compared={true} onToggleCompare={jest.fn()} />);

    // Assert
    expect(screen.getByText('Scooter')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Comparing' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Remove saved item' })).toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: 'Remove saved item' }));
    await waitFor(() => expect(setFavorite).toHaveBeenCalledWith('m-1', false));
  });
});
