import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { NotificationBell } from '../../src/components/NotificationBell';

const mockApi = jest.fn();
const mockUseApp = jest.fn();

jest.mock('../../src/services/apiClient', () => ({
  api: (...args: unknown[]) => mockApi(...args),
}));
jest.mock('../../src/context/AppContext', () => ({
  useApp: () => mockUseApp(),
}));

describe('Frontend Integration: Role-Aware Notifications Navigation Workflow', () => {
  beforeEach(() => {
    mockApi.mockReset();
  });

  it('routes SALE staff from notification dropdown directly to /staff/seller/orders/:id and clears unread badge', async () => {
    // Arrange
    mockUseApp.mockReturnValue({ role: 'SALE' });
    mockApi.mockImplementation(async (path: string, init?: RequestInit) => {
      if (init?.method === 'PATCH') return { read: true };
      return {
        unread: 2,
        data: [
          {
            id: 'notif-1',
            title: 'Đơn đặt cọc mới #ORD-2026',
            body: 'Khách hàng vừa hoàn tất đặt cọc online',
            entity_type: 'ORDER',
            entity_id: 'ord-2026',
            created_at: '2026-05-01T10:00:00Z',
            read_at: null,
          },
        ],
      };
    });
    const user = userEvent.setup();

    // Act
    render(
      <MemoryRouter initialEntries={['/staff/seller/today']}>
        <NotificationBell />
        <Routes>
          <Route path="/staff/seller/today" element={<div>Seller Today</div>} />
          <Route path="/staff/seller/orders/:id" element={<h1>Seller Order Detail View</h1>} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByText('2')).toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: /Thông báo/i }));
    await user.click(await screen.findByRole('link', { name: /Đơn đặt cọc mới #ORD-2026/i }));

    // Assert
    expect(await screen.findByText('Seller Order Detail View')).toBeInTheDocument();
    expect(mockApi).toHaveBeenCalledWith('/notifications/notif-1/read', { method: 'PATCH' });
    expect(screen.getByText('1')).toBeInTheDocument();
  });
});
