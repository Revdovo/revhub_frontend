import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { CatalogPage } from '../../src/features/catalog/components/CatalogPage';
import { useApp } from '../../src/context/AppContext';
import { useCustomerServices } from '../../src/services/customer/useCustomerServices';
import type { MotorbikeModel } from '../../src/types';

jest.mock('../../src/context/AppContext', () => ({ useApp: jest.fn() }));
jest.mock('../../src/services/customer/useCustomerServices', () => ({ useCustomerServices: jest.fn() }));

const mockedUseApp = useApp as jest.Mock;
const mockedUseServices = useCustomerServices as jest.Mock;

const models: MotorbikeModel[] = [
  {
    id: 'm1',
    name: 'Honda Vision 2026',
    brand: 'Honda',
    category: 'SCOOTER',
    basePrice: 36_800_000,
    rating: 4.8,
    images: [], isActive: true, stockAvailable: 2, stockReserved: 0, year: 2026, reviewsCount: 30,
    image: '/vision.jpg',
    description: 'Xe tay ga đô thị',
    specs: { seatHeightMm: 785, curbWeightKg: 94 },
  },
  {
    id: 'm2',
    name: 'Yamaha Janus 125',
    brand: 'Yamaha',
    category: 'SCOOTER',
    basePrice: 29_150_000,
    rating: 4.6,
    images: [], isActive: true, stockAvailable: 2, stockReserved: 0, year: 2026, reviewsCount: 18,
    image: '/janus.jpg',
    description: 'Nhỏ gọn tiết kiệm',
    specs: { seatHeightMm: 770, curbWeightKg: 99 },
  },
];

describe('Catalog Filter & Compare Integration', () => {
  const catalogList = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockedUseApp.mockReturnValue({ language: 'vi' });
    catalogList.mockResolvedValue(models);
    mockedUseServices.mockReturnValue({
      language: 'vi',
      catalog: { list: catalogList },
      favorites: { list: jest.fn().mockResolvedValue([]), set: jest.fn() },
    });
  });

  const renderCatalog = () =>
    render(
      <MemoryRouter initialEntries={['/catalog']}>
        <Routes>
          <Route path="/catalog" element={<CatalogPage />} />
          <Route path="*" element={<div data-testid="detail-route">Detail</div>} />
        </Routes>
      </MemoryRouter>,
    );

  it('renders catalog cards from mocked service', async () => {
    renderCatalog();
    expect(await screen.findByText('Honda Vision 2026')).toBeInTheDocument();
    expect(screen.getByText('Yamaha Janus 125')).toBeInTheDocument();
  });

  it('filters catalog list by search query and triggers API re-fetch', async () => {
    renderCatalog();
    await screen.findByText('Honda Vision 2026');
    const searchInput = screen.getByPlaceholderText('Tìm mẫu xe hoặc thương hiệu');
    await userEvent.type(searchInput, 'Vision');
    await waitFor(() => {
      expect(catalogList).toHaveBeenCalledWith(expect.objectContaining({ query: 'Vision' }));
    });
  });

  it('adds 2 vehicles to CompareDrawer and opens side-by-side modal', async () => {
    renderCatalog();
    await screen.findByText('Honda Vision 2026');
    const compareButtons = screen.getAllByRole('button', { name: /So sánh/i });
    await userEvent.click(compareButtons[0]);
    await userEvent.click(compareButtons[1]);

    expect(screen.getByText('So sánh (2/3)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /So sánh đối đầu/i }));
    expect(screen.getByRole('dialog', { name: 'So sánh xe máy' })).toBeInTheDocument();
  });

  it('navigates to vehicle detail route when clicking a vehicle card', async () => {
    renderCatalog();
    await screen.findByText('Honda Vision 2026');
    await userEvent.click(screen.getAllByRole('button', { name: /Xe tay ga/i })[0]);
    expect(await screen.findByTestId('detail-route')).toBeInTheDocument();
  });
});


