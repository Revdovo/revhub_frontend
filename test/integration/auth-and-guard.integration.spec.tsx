import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { CustomerRouteGuard } from '../../src/components/CustomerRouteGuard';

let mockAuthState = {
  currentUser: null as { id: string; email: string } | null,
  role: 'GUEST' as 'GUEST' | 'CUSTOMER' | 'SALE' | 'ADMIN',
  language: 'vi' as 'vi' | 'en',
  setActiveModal: jest.fn() as (next: string) => void,
};

jest.mock('../../src/context/AppContext', () => ({
  useApp: () => mockAuthState,
}));

function ProtectedCheckoutHarness() {
  const [modal, setModal] = useState<'none' | 'login'>('none');
  const [, setTick] = useState(0);

  mockAuthState.setActiveModal = (next: string) => {
    if (next === 'login') setModal('login');
  };

  const simulateCustomerSignIn = () => {
    mockAuthState = {
      ...mockAuthState,
      currentUser: { id: 'cust-1', email: 'buyer@revhub.vn' },
      role: 'CUSTOMER',
    };
    setModal('none');
    setTick((n) => n + 1);
  };

  return (
    <MemoryRouter initialEntries={['/checkout']}>
      <Routes>
        <Route element={<CustomerRouteGuard />}>
          <Route path="/checkout" element={<h1>Thanh toán đặt cọc Showroom</h1>} />
        </Route>
      </Routes>
      {modal === 'login' && (
        <div role="dialog" aria-label="Đăng nhập tài khoản">
          <button type="button" onClick={simulateCustomerSignIn}>
            Xác nhận đăng nhập khách hàng
          </button>
        </div>
      )}
    </MemoryRouter>
  );
}

describe('Frontend Integration: Authentication & Customer Route Guard Flow', () => {
  beforeEach(() => {
    mockAuthState = { currentUser: null, role: 'GUEST', language: 'vi', setActiveModal: jest.fn() };
  });

  it('blocks unauthenticated user, opens login dialog, and unlocks /checkout after sign-in', async () => {
    // Arrange
    const user = userEvent.setup();
    render(<ProtectedCheckoutHarness />);

    // Assert: initially blocked
    expect(screen.getByText('Đăng nhập để tiếp tục')).toBeInTheDocument();
    expect(screen.queryByText('Thanh toán đặt cọc Showroom')).not.toBeInTheDocument();

    // Act: click sign-in & authenticate
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    expect(screen.getByRole('dialog', { name: 'Đăng nhập tài khoản' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Xác nhận đăng nhập khách hàng' }));

    // Assert: protected checkout unlocked
    expect(screen.getByText('Thanh toán đặt cọc Showroom')).toBeInTheDocument();
  });
});
