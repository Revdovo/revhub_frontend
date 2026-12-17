import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { ChatWidget } from '../../src/features/chatbot/ChatWidget';
import { useApp } from '../../src/context/AppContext';
import { api } from '../../src/services/apiClient';

jest.mock('../../src/context/AppContext', () => ({ useApp: jest.fn() }));
jest.mock('../../src/services/apiClient', () => {
  const actual = jest.requireActual('../../src/services/apiClient');
  return { ...actual, api: jest.fn(), streamApiEvents: jest.fn() };
});

const mockedUseApp = useApp as jest.Mock;
const mockedApi = api as jest.Mock;

describe('AI Chatbot Advisor Integration', () => {
  beforeAll(() => {
    if (!globalThis.crypto?.randomUUID) {
      Object.defineProperty(globalThis, 'crypto', {
        value: { randomUUID: () => `uuid-${Math.random().toString(36).slice(2)}` },
        configurable: true,
      });
    }
    Element.prototype.scrollIntoView = jest.fn();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    mockedUseApp.mockReturnValue({
      currentUser: { id: 'u1', fullName: 'Minh', email: 'minh@revhub.vn', role: 'CUST' },
      authReady: true,
      role: 'CUST',
      language: 'vi',
      isDarkMode: false,
      setActiveModal: jest.fn(),
    });
  });

  it('opens chat widget when chatbot status is enabled', async () => {
    mockedApi.mockImplementation(async (path: string) => {
      if (path === '/chatbot/status') return { enabled: true };
      if (path.startsWith('/chatbot/conversations')) return [];
      return {};
    });

    render(<MemoryRouter><ChatWidget /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: 'Mở trợ lý tư vấn chọn xe' }));
    expect(await screen.findByRole('textbox', { name: 'Nhập câu hỏi tư vấn' })).toBeInTheDocument();
  });

  it('sends customer query and displays parsed recommendations and quick replies', async () => {
    mockedApi.mockImplementation(async (path: string) => {
      if (path === '/chatbot/status') return { enabled: true };
      if (path.startsWith('/chatbot/conversations')) return [];
      if (path === '/chatbot/sessions') return { sessionId: 'sess-1', status: 'AI_ACTIVE' };
      if (path === '/chatbot/messages') {
        return {
          sessionId: 'sess-1',
          status: 'AI_ACTIVE',
          message: 'Với chiều cao 1m58, bạn rất hợp Honda Vision.',
          parsed: {
            message: 'Với chiều cao 1m58, bạn rất hợp Honda Vision.',
            quickReplies: ['Xem chi tiết Vision'],
            recommendations: [
              { productModelId: 'm1', slug: 'honda-vision', name: 'Honda Vision', price: 36_800_000, fitTier: 'GOOD_FIT' },
            ],
            handoff: { required: false },
          },
        };
      }
      return {};
    });

    render(<MemoryRouter><ChatWidget /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: 'Mở trợ lý tư vấn chọn xe' }));
    const input = await screen.findByRole('textbox', { name: 'Nhập câu hỏi tư vấn' });
    await userEvent.type(input, 'Tôi cao 1m58 tìm xe dưới 40 triệu{enter}');

    expect(await screen.findByText(/Với chiều cao 1m58, bạn rất hợp Honda Vision/i)).toBeInTheDocument();
    expect(screen.getByText('Xem chi tiết Vision')).toBeInTheDocument();
  });

  it('shows graceful fallback notice when backend chatbot endpoint fails', async () => {
    mockedApi.mockImplementation(async (path: string) => {
      if (path === '/chatbot/status') return { enabled: true };
      if (path.startsWith('/chatbot/conversations')) return [];
      if (path === '/chatbot/sessions') return { sessionId: 'sess-1', status: 'AI_ACTIVE' };
      if (path === '/chatbot/messages') throw new Error('503 Service Unavailable');
      return {};
    });

    render(<MemoryRouter><ChatWidget /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: 'Mở trợ lý tư vấn chọn xe' }));
    const input = await screen.findByRole('textbox', { name: 'Nhập câu hỏi tư vấn' });
    await userEvent.type(input, 'Tư vấn xe điện{enter}');

    await waitFor(() => {
      expect(mockedApi).toHaveBeenCalledWith('/chatbot/messages', expect.any(Object));
    });
    expect(await screen.findByText(/Hệ thống đang tạm thời gián đoạn/i)).toBeInTheDocument();
  });
});
