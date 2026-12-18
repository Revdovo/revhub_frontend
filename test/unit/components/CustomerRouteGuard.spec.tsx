import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { CustomerRouteGuard } from '../../../src/components/CustomerRouteGuard';
import { useApp } from '../../../src/context/AppContext';

jest.mock('../../../src/context/AppContext', () => ({
  useApp: jest.fn(),
}));

const mockedUseApp = useApp as jest.Mock;

describe('CustomerRouteGuard', () => {
  const renderGuard = () =>
    render(
      <MemoryRouter initialEntries={['/cart']}>
        <Routes>
          <Route element={<CustomerRouteGuard />}>
            <Route path="/cart" element={<div data-testid="protected-cart">Cart Page</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

  it('prompts unauthenticated visitor to sign in (Vietnamese) and opens login modal on click', async () => {
    const setActiveModal = jest.fn();
    mockedUseApp.mockReturnValue({ currentUser: null, role: 'GUEST', language: 'vi', setActiveModal });

    renderGuard();
    expect(screen.getByText('Đăng nhập để tiếp tục')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    expect(setActiveModal).toHaveBeenCalledWith('login');
  });

  it('renders English prompt when language is en', () => {
    mockedUseApp.mockReturnValue({ currentUser: null, role: 'GUEST', language: 'en', setActiveModal: jest.fn() });
    renderGuard();
    expect(screen.getByText('Sign in to continue')).toBeInTheDocument();
  });

  it('blocks SALE and ADMIN accounts with Staff Portal link', () => {
    mockedUseApp.mockReturnValue({ currentUser: { id: 's1' }, role: 'SALE', language: 'vi', setActiveModal: jest.fn() });
    renderGuard();
    expect(screen.getByText('Khu vực dành cho khách hàng')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mở Cổng vận hành' })).toHaveAttribute('href', '/staff');
  });

  it('blocks ADMIN account in English', () => {
    mockedUseApp.mockReturnValue({ currentUser: { id: 'a1' }, role: 'ADMIN', language: 'en', setActiveModal: jest.fn() });
    renderGuard();
    expect(screen.getByText('Customer-only area')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open Staff Portal' })).toHaveAttribute('href', '/staff');
  });

  it('renders protected Outlet for authenticated CUSTOMER', () => {
    mockedUseApp.mockReturnValue({ currentUser: { id: 'c1' }, role: 'CUSTOMER', language: 'vi', setActiveModal: jest.fn() });
    renderGuard();
    expect(screen.getByTestId('protected-cart')).toBeInTheDocument();
  });
});
