import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { NotificationBell } from '../../../src/components/NotificationBell';
import { api } from '../../../src/services/apiClient';
import { useApp } from '../../../src/context/AppContext';

jest.mock('../../../src/services/apiClient', () => ({ api: jest.fn() }));
jest.mock('../../../src/context/AppContext', () => ({ useApp: jest.fn() }));

const mockedApi = api as jest.Mock;
const mockedUseApp = useApp as jest.Mock;

describe('NotificationBell', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedUseApp.mockReturnValue({ role: 'CUSTOMER' });
  });

  it('displays unread badge and caps >99 as 99+', async () => {
    mockedApi.mockResolvedValue({ data: [], unread: 120 });
    render(<MemoryRouter><NotificationBell /></MemoryRouter>);
    expect(await screen.findByText('99+')).toBeInTheDocument();
  });

  it('opens dropdown, lists notifications, and marks unread item as read on click', async () => {
    mockedApi
      .mockResolvedValueOnce({
        unread: 1,
        data: [
          {
            id: 'n1',
            title: 'Đặt cọc thành công',
            body: 'Đơn REV-001 đã xác nhận',
            entity_type: 'ORDER',
            entity_id: 'ord-1',
            created_at: '2026-05-01',
            read_at: null,
          },
        ],
      })
      .mockResolvedValueOnce({
        unread: 1,
        data: [
          {
            id: 'n1',
            title: 'Đặt cọc thành công',
            body: 'Đơn REV-001 đã xác nhận',
            entity_type: 'ORDER',
            entity_id: 'ord-1',
            created_at: '2026-05-01',
            read_at: null,
          },
        ],
      })
      .mockResolvedValueOnce(null);

    render(<MemoryRouter><NotificationBell /></MemoryRouter>);
    const bell = await screen.findByRole('button', { name: /Thông báo/i });
    await userEvent.click(bell);

    const link = await screen.findByRole('link', { name: /Đặt cọc thành công/i });
    expect(link).toHaveAttribute('href', '/orders/ord-1');
    await userEvent.click(link);

    await waitFor(() => {
      expect(mockedApi).toHaveBeenCalledWith('/notifications/n1/read', { method: 'PATCH' });
    });
  });

  it('uses staff order link for ADMIN and SALE roles', async () => {
    mockedUseApp.mockReturnValue({ role: 'ADMIN' });
    mockedApi.mockResolvedValue({
      unread: 1,
      data: [
        { id: 'n2', title: 'Yêu cầu hoàn cọc', body: 'Kiểm tra đơn', entity_type: 'ORDER', entity_id: 'ord-2', created_at: '2026-05-01', read_at: '2026-05-01' },
      ],
    });

    render(<MemoryRouter><NotificationBell /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: /Thông báo/i }));
    expect(await screen.findByRole('link', { name: /Yêu cầu hoàn cọc/i })).toHaveAttribute('href', '/staff/admin/orders/ord-2');
  });

  it('closes dropdown when pressing Escape', async () => {
    mockedApi.mockResolvedValue({ unread: 0, data: [] });
    render(<MemoryRouter><NotificationBell /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: /Thông báo/i }));
    expect(await screen.findByText('Chưa có thông báo')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByText('Chưa có thông báo')).not.toBeInTheDocument();
  });

  it('shows error alert when loading notifications fails', async () => {
    mockedApi.mockRejectedValue(new Error('Network error'));
    render(<MemoryRouter><NotificationBell /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: /Thông báo/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Không tải được thông báo');
  });
});
