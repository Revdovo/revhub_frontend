import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { NotificationBell } from '../../../src/components/NotificationBell';

const mockApi = jest.fn();
const mockUseApp = jest.fn();

jest.mock('../../../src/services/apiClient', () => ({
  api: (...args: unknown[]) => mockApi(...args),
}));
jest.mock('../../../src/context/AppContext', () => ({
  useApp: () => mockUseApp(),
}));

describe('NotificationBell', () => {
  beforeEach(() => {
    mockApi.mockReset();
  });

  it('loads notifications, renders unread badge, routes by role, and marks notification as read on click', async () => {
    // Arrange
    mockUseApp.mockReturnValue({ role: 'CUSTOMER' });
    mockApi.mockResolvedValue({
      unread: 1,
      data: [
        {
          id: 'n-1',
          title: 'Đơn hàng đã xác nhận cọc',
          body: 'Xe đã sẵn sàng chuẩn bị giấy tờ',
          entity_type: 'ORDER',
          entity_id: 'ord-99',
          created_at: '2026-05-01T10:00:00Z',
          read_at: null,
        },
      ],
    });
    const user = userEvent.setup();

    // Act
    render(
      <MemoryRouter>
        <NotificationBell />
      </MemoryRouter>,
    );

    // Assert
    await waitFor(() => expect(screen.getByText('1')).toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: /Thông báo/i }));
    const link = await screen.findByRole('link', { name: /Đơn hàng đã xác nhận cọc/i });
    expect(link).toHaveAttribute('href', '/orders/ord-99');

    await user.click(link);
    await waitFor(() => expect(mockApi).toHaveBeenCalledWith('/notifications/n-1/read', { method: 'PATCH' }));
  });

  it('displays alert message when loading notifications fails', async () => {
    // Arrange
    mockUseApp.mockReturnValue({ role: 'ADMIN' });
    mockApi.mockRejectedValue(new Error('offline'));
    const user = userEvent.setup();

    // Act
    render(
      <MemoryRouter>
        <NotificationBell />
      </MemoryRouter>,
    );
    await user.click(screen.getByRole('button', { name: /Thông báo/i }));

    // Assert
    expect(await screen.findByRole('alert')).toHaveTextContent('Không tải được thông báo');
  });
});
