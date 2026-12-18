import { paginateAll } from '../../../src/services/staff/paginateAll';
import {
  buildCustomerListPath,
  mapCustomerDetail,
  mapCustomerListResponse,
} from '../../../src/services/staff/adminCustomers';

describe('staff services', () => {
  describe('paginateAll', () => {
    it('returns first page immediately when total fits in one page', async () => {
      const fetchPage = jest.fn().mockResolvedValue({ data: [{ id: 1 }, { id: 2 }], page: 1, pageSize: 100, total: 2 });
      const res = await paginateAll(fetchPage);
      expect(res).toEqual([{ id: 1 }, { id: 2 }]);
      expect(fetchPage).toHaveBeenCalledTimes(1);
    });

    it('fetches remaining pages in parallel batches according to concurrency', async () => {
      const fetchPage = jest.fn().mockImplementation(async (page: number) => ({
        data: [{ id: page }],
        page,
        pageSize: 2,
        total: 7,
      }));
      const res = await paginateAll(fetchPage, 2, 2);
      expect(res).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }]);
      expect(fetchPage).toHaveBeenCalledTimes(4);
    });

    it('returns empty array when total is 0', async () => {
      const fetchPage = jest.fn().mockResolvedValue({ data: [], page: 1, pageSize: 50, total: 0 });
      const res = await paginateAll(fetchPage, 50);
      expect(res).toEqual([]);
    });
  });

  describe('adminCustomers helpers', () => {
    it('builds customer list path with defaults and trimmed query', () => {
      expect(buildCustomerListPath()).toBe('/admin/customers?page=1&pageSize=20');
      expect(buildCustomerListPath({ page: 2, pageSize: 50, query: '  minh  ' })).toBe(
        '/admin/customers?page=2&pageSize=50&q=minh',
      );
    });

    it('maps snake_case customer list rows to camelCase domain objects', () => {
      const res = mapCustomerListResponse({
        page: 1,
        pageSize: 20,
        total: 1,
        data: [{ id: 'c1', full_name: 'Nguyễn An', phone: '0901234567', created_at: '2026-05-01T00:00:00Z' }],
      });
      expect(res.data[0]).toEqual({
        id: 'c1',
        fullName: 'Nguyễn An',
        phone: '0901234567',
        createdAt: '2026-05-01T00:00:00Z',
      });
    });

    it('maps customer detail with orders and null fallbacks', () => {
      const detail = mapCustomerDetail({
        id: 'c2',
        full_name: null,
        phone: null,
        created_at: null,
        orders: [{ id: 'o1', order_code: 'REV-001', status: 'DEPOSITED', total_amount: '42000000', created_at: '2026-05-02' }],
      });
      expect(detail.fullName).toBe('');
      expect(detail.orders[0]).toEqual({
        id: 'o1',
        orderCode: 'REV-001',
        status: 'DEPOSITED',
        totalAmount: 42_000_000,
        createdAt: '2026-05-02',
      });
    });
  });
});
