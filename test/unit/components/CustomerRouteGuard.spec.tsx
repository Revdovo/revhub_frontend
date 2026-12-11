import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { CustomerRouteGuard } from '../../../src/components/CustomerRouteGuard';

const mockUseApp = jest.fn();
jest.mock('../../../src/context/AppContext', () => ({
  useApp: () => mockUseApp(),
}));

describe('CustomerRouteGuard', () => {
  const renderGuard = () =>
    render(
      <MemoryRouter initialEntries={['/orders']}>
        <Routes>
          <Route element={<CustomerRouteGuard />}>
            <Route path="/orders" element={<div>Protected Orders Page</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

  it('prompts unauthenticated visitors to sign in and opens login modal on click', async () => {
    // Arrange
    const setActiveModal = jest.fn();
    mockUseApp.mockReturnValue({ currentUser: null, role: 'GUEST', language: 'vi', setActiveModal });
    const user = userEvent.setup();

    // Act
    renderGuard();
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    // Assert
    expect(screen.getByText('Đăng nhập để tiếp tục')).toBeInTheDocument();
    expect(setActiveModal).toHaveBeenCalledWith('login');
  });

  it('renders English guest prompt and Vietnamese staff prompt', () => {
    // Arrange & Act: English guest
    mockUseApp.mockReturnValue({ currentUser: null, role: 'GUEST', language: 'en', setActiveModal: jest.fn() });
    const { unmount } = renderGuard();
    expect(screen.getByText('Sign in to continue')).toBeInTheDocument();
    unmount();

    // Arrange & Act: Vietnamese SALE staff
    mockUseApp.mockReturnValue({
      currentUser: { id: 's-2', email: 'sale@revhub.vn' },
      role: 'SALE',
      language: 'vi',
      setActiveModal: jest.fn(),
    });
    renderGuard();
    expect(screen.getByText('Khu vực dành cho khách hàng')).toBeInTheDocument();
  });

  it('blocks staff accounts (SALE/ADMIN) and links to Staff Portal', () => {
    // Arrange
    mockUseApp.mockReturnValue({
      currentUser: { id: 's-1', email: 'staff@revhub.vn' },
      role: 'ADMIN',
      language: 'en',
      setActiveModal: jest.fn(),
    });

    // Act
    renderGuard();

    // Assert
    expect(screen.getByText('Customer-only area')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open Staff Portal' })).toHaveAttribute('href', '/staff');
  });

  it('renders protected child route for authenticated CUSTOMER users', () => {
    // Arrange
    mockUseApp.mockReturnValue({
      currentUser: { id: 'c-1', email: 'cust@revhub.vn' },
      role: 'CUSTOMER',
      language: 'vi',
      setActiveModal: jest.fn(),
    });

    // Act
    renderGuard();

    // Assert
    expect(screen.getByText('Protected Orders Page')).toBeInTheDocument();
  });
});
