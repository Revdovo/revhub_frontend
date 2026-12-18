import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { OrdersPage } from '../../src/features/orders/components/OrdersPage';
import { NotificationBell } from '../../src/components/NotificationBell';
import { useApp } from '../../src/context/AppContext';
import { useCustomerServices } from '../../src/services/customer/useCustomerServices';
import { api } from '../../src/services/apiClient';
import type { OrderBooking } from '../../src/types';

jest.mock('../../src/context/AppContext', () => ({ useApp: jest.fn() }));
jest.mock('../../src/services/customer/useCustomerServices', () => ({ useCustomerServices: jest.fn() }));
jest.mock('../../src/services/apiClient', () => ({ api: jest.fn() }));

const mockedUseApp = useApp as jest.Mock;
const mockedUseServices = useCustomerServices as jest.Mock;
const mockedApi = api as jest.Mock;

const sampleOrder = {
  id: 'ord-1',
  orderCode: 'REV-2026-0001',
  userId: 'u1',
  vehicleModelId: 'm1',
  vehicleModelName: 'Honda Vision 2026',
  province: 'TP. Hồ Chí Minh',
  paperworkPackage: 'FULL',
  deliveryMethod: 'STORE',
  depositAmount: 2_000_000,
  totalPrice: 42_000_000,
  remainingBalance: 40_000_000,
  status: 'DEPOSITED',
  createdAt: '2026-06-10T08:00:00Z',
};

describe('Orders & Notifications Integration', () => {
  const listOrders = jest.fn();
  const listCatalog = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockedUseApp.mockReturnValue({ language: 'vi', role: 'CUSTOMER', currentUser: { id: 'u1' } });
    listOrders.mockResolvedValue([sampleOrder]);
    listCatalog.mockResolvedValue([{ id: 'm1', nameEn: 'Honda Vision 2026' }]);
    mockedUseServices.mockReturnValue({
      language: 'vi',
      orders: { list: listOrders },
      catalog: { list: listCatalog },
    });
  });

  it('renders customer orders with deposit status and formatted amounts', async () => {
    render(
      <MemoryRouter>
        <OrdersPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText(/REV-2026-0001/)).toBeInTheDocument();
    expect(screen.getByText('Honda Vision 2026')).toBeInTheDocument();
    expect(screen.getByText(/Đã xác nhận cọc/)).toBeInTheDocument();
  });

  it('shows empty state with catalog link when customer has no orders', async () => {
    listOrders.mockResolvedValue([]);
    render(
      <MemoryRouter>
        <OrdersPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Bạn chưa có đơn hàng')).toBeInTheDocument();
  });

  it('filters out orders belonging to other users', async () => {
    listOrders.mockResolvedValue([sampleOrder, { ...sampleOrder, id: 'ord-2', orderCode: 'REV-OTHER', userId: 'u-other' }]);
    render(
      <MemoryRouter>
        <OrdersPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText(/REV-2026-0001/)).toBeInTheDocument();
    expect(screen.queryByText(/REV-OTHER/)).not.toBeInTheDocument();
  });

  it('marks order notification as read and navigates to order detail page', async () => {
    mockedApi
      .mockResolvedValueOnce({
        unread: 1,
        data: [
          { id: 'n1', title: 'Đơn REV-2026-0001', body: 'Đã xác nhận tiền cọc', entity_type: 'ORDER', entity_id: 'ord-1', created_at: '2026-06-10', read_at: null },
        ],
      })
      .mockResolvedValueOnce({
        unread: 1,
        data: [
          { id: 'n1', title: 'Đơn REV-2026-0001', body: 'Đã xác nhận tiền cọc', entity_type: 'ORDER', entity_id: 'ord-1', created_at: '2026-06-10', read_at: null },
        ],
      })
      .mockResolvedValueOnce(null);

    render(
      <MemoryRouter initialEntries={['/']}>
        <NotificationBell />
        <Routes>
          <Route path="/" element={<div />} />
          <Route path="/orders/:id" element={<div data-testid="order-detail-view">Order Detail</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await userEvent.click(await screen.findByRole('button', { name: /Thông báo/i }));
    await userEvent.click(await screen.findByRole('link', { name: /Đơn REV-2026-0001/i }));

    await waitFor(() => {
      expect(mockedApi).toHaveBeenCalledWith('/notifications/n1/read', { method: 'PATCH' });
      expect(screen.getByTestId('order-detail-view')).toBeInTheDocument();
    });
  });
});


