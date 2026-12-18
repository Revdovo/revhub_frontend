import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { LoginModal } from '../../src/features/auth/components/LoginModal';
import { CustomerRouteGuard } from '../../src/components/CustomerRouteGuard';
import { useApp } from '../../src/context/AppContext';
import { authApi, ApiError } from '../../src/services/apiClient';

jest.mock('../../src/context/AppContext', () => ({ useApp: jest.fn() }));
jest.mock('../../src/services/apiClient', () => {
  const actual = jest.requireActual('../../src/services/apiClient');
  return {
    ...actual,
    authApi: {
      signIn: jest.fn(),
      signUp: jest.fn(),
      requestPasswordReset: jest.fn(),
    },
  };
});

const mockedUseApp = useApp as jest.Mock;
const mockedAuthApi = authApi as jest.Mocked<typeof authApi>;

describe('Auth Login & Route Guard Integration', () => {
  const acceptUser = jest.fn();
  const reloadCurrentUser = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    reloadCurrentUser.mockResolvedValue(undefined);
    mockedUseApp.mockReturnValue({
      currentUser: null,
      role: 'GUEST',
      language: 'vi',
      isDarkMode: false,
      setActiveModal: jest.fn(),
      acceptUser,
      reloadCurrentUser,
    });
  });

  it('submits valid sign-in credentials, updates app user, and closes modal', async () => {
    const onClose = jest.fn();
    mockedAuthApi.signIn.mockResolvedValue({
      user: { id: 'u1', email: 'khach@revhub.vn', role: 'CUSTOMER', full_name: 'Khách', phone: '0901234567' },
      session: { access_token: 't1', refresh_token: 'r1' },
    });

    const { container } = render(<LoginModal onClose={onClose} />);
    await userEvent.type(container.querySelector('input[type="email"]')!, 'khach@revhub.vn');
    await userEvent.type(container.querySelector('input[type="password"]')!, 'Password123!');
    await userEvent.click(container.querySelector('button[type="submit"]')!);

    await waitFor(() => {
      expect(acceptUser).toHaveBeenCalledWith(expect.objectContaining({ id: 'u1', email: 'khach@revhub.vn' }));
      expect(onClose).toHaveBeenCalled();
    });
  });

  it('displays API authentication error message on invalid credentials', async () => {
    mockedAuthApi.signIn.mockRejectedValue(new ApiError('Email hoặc mật khẩu không đúng', 401));
    const { container } = render(<LoginModal onClose={jest.fn()} />);

    await userEvent.type(container.querySelector('input[type="email"]')!, 'wrong@revhub.vn');
    await userEvent.type(container.querySelector('input[type="password"]')!, 'WrongPass1!');
    await userEvent.click(container.querySelector('button[type="submit"]')!);

    expect(await screen.findByText(/Email hoặc mật khẩu không đúng/i)).toBeInTheDocument();
  });

  it('switches to sign-up mode and registers a new customer account', async () => {
    mockedAuthApi.signUp.mockResolvedValue({
      user: { id: 'u2', email: 'moi@revhub.vn', role: 'CUSTOMER', full_name: 'Nguyễn Mới', phone: '0909888777' },
      session: { access_token: 't2', refresh_token: 'r2' },
      needsEmailConfirmation: false,
    });
    const onClose = jest.fn();
    const { container } = render(<LoginModal onClose={onClose} />);

    await userEvent.click(screen.getByRole('button', { name: 'Tạo tài khoản mới' }));
    await userEvent.type(screen.getByLabelText('Họ và tên'), 'Nguyễn Mới');
    await userEvent.type(screen.getByLabelText('Số điện thoại'), '0909888777');
    await userEvent.type(screen.getByLabelText('Email'), 'moi@revhub.vn');
    const pwInputs = container.querySelectorAll('input[type="password"]');
    await userEvent.type(pwInputs[0], 'Password123!');
    if (pwInputs[1]) await userEvent.type(pwInputs[1], 'Password123!');
    await userEvent.click(container.querySelector('button[type="submit"]')!);

    await waitFor(() => {
      expect(mockedAuthApi.signUp).toHaveBeenCalled();
    });
  });

  it('enforces customer-only route access in CustomerRouteGuard across roles', () => {
    mockedUseApp.mockReturnValue({ currentUser: { id: 'staff-1' }, role: 'SALE', language: 'vi', setActiveModal: jest.fn() });
    render(
      <MemoryRouter initialEntries={['/checkout']}>
        <Routes>
          <Route element={<CustomerRouteGuard />}>
            <Route path="/checkout" element={<div>Checkout</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Khu vực dành cho khách hàng')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mở Cổng vận hành' })).toHaveAttribute('href', '/staff');
  });
});
