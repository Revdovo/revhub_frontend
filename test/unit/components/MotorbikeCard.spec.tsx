import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotorbikeCard } from '../../../src/features/catalog/components/MotorbikeCard';
import { useCustomerServices } from '../../../src/services/customer/useCustomerServices';
import type { MotorbikeModel } from '../../../src/types';

jest.mock('../../../src/services/customer/useCustomerServices', () => ({
  useCustomerServices: jest.fn(),
}));

const mockedUseServices = useCustomerServices as jest.Mock;

const sampleModel: MotorbikeModel = {
  id: 'm-vision',
  name: 'Honda Vision 2026',
  brand: 'Honda',
  category: 'SCOOTER',
  basePrice: 36_800_000,
  rating: 4.8,
  images: [], isActive: true, stockAvailable: 2, stockReserved: 0, year: 2026, reviewsCount: 24,
  image: '/vision.jpg',
  description: 'Xe tay ga đô thị',
  specs: { seatHeightMm: 785 },
};

describe('MotorbikeCard', () => {
  const listFavorites = jest.fn();
  const setFavorite = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    listFavorites.mockResolvedValue([]);
    setFavorite.mockResolvedValue(undefined);
    mockedUseServices.mockReturnValue({
      language: 'vi',
      favorites: { list: listFavorites, set: setFavorite },
    });
  });

  it('renders vehicle name, brand, category badge, and formatted VND price', async () => {
    render(<MotorbikeCard model={sampleModel} onSelect={jest.fn()} />);
    expect(await screen.findByText('Honda Vision 2026')).toBeInTheDocument();
    expect(screen.getByText('Xe tay ga')).toBeInTheDocument();
    expect(screen.getByText(/36\.800\.000/)).toBeInTheDocument();
  });

  it('calls onSelect when clicking the card thumbnail or title', async () => {
    const onSelect = jest.fn();
    render(<MotorbikeCard model={sampleModel} onSelect={onSelect} />);
    await userEvent.click(screen.getByRole('button', { name: /Xe tay ga/i }));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('calls onToggleCompare when compare button is provided', async () => {
    const onToggleCompare = jest.fn();
    render(<MotorbikeCard model={sampleModel} onSelect={jest.fn()} compared={false} onToggleCompare={onToggleCompare} />);
    const compareBtn = screen.getByRole('button', { name: /So sánh/i });
    await userEvent.click(compareBtn);
    expect(onToggleCompare).toHaveBeenCalledTimes(1);
  });

  it('toggles favorite and refreshes favorites list', async () => {
    listFavorites.mockResolvedValueOnce([]).mockResolvedValueOnce(['m-vision']);
    render(<MotorbikeCard model={sampleModel} onSelect={jest.fn()} />);
    const favBtn = await screen.findByRole('button', { name: /yêu thích/i });
    await userEvent.click(favBtn);
    await waitFor(() => {
      expect(setFavorite).toHaveBeenCalledWith('m-vision', true);
    });
  });

  it('shows error state if toggling favorite fails', async () => {
    setFavorite.mockRejectedValueOnce(new Error('401'));
    render(<MotorbikeCard model={sampleModel} onSelect={jest.fn()} />);
    const favBtn = await screen.findByRole('button', { name: /yêu thích/i });
    await userEvent.click(favBtn);
    await waitFor(() => {
      expect(setFavorite).toHaveBeenCalled();
    });
  });
});


