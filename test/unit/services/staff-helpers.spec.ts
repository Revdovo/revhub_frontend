import {
  buildCustomerListPath,
  mapCustomerDetail,
  mapCustomerListResponse,
} from '../../../src/services/staff/adminCustomers';
import { paginateAll } from '../../../src/services/staff/paginateAll';

describe('Staff Service Helpers (adminCustomers & paginateAll)', () => {
  it('builds customer query path and maps list & detail DTOs', () => {
    // Arrange & Act
    const path = buildCustomerListPath({ query: '  Minh  ', page: 2, pageSize: 25 });
    const defaultPath = buildCustomerListPath();
    const list = mapCustomerListResponse({
      data: [{ id: 'c-1', full_name: 'Minh', phone: '0901', created_at: '2026-01-01' }],
      page: 1,
      pageSize: 20,
      total: 1,
    });
    const detail = mapCustomerDetail({
      id: 'c-1',
      full_name: 'Minh',
      phone: null,
      orders: [{ id: 'o-1', order_code: 'ORD-1', status: 'DEPOSITED', total_amount: '35000000', created_at: '2026-01-02' }],
    });

    // Assert
    expect(path).toBe('/admin/customers?page=2&pageSize=25&q=Minh');
    expect(defaultPath).toBe('/admin/customers?page=1&pageSize=20');
    expect(list.data[0]).toEqual({ id: 'c-1', fullName: 'Minh', phone: '0901', createdAt: '2026-01-01' });
    expect(detail.orders[0]).toMatchObject({ id: 'o-1', orderCode: 'ORD-1', totalAmount: 35_000_000 });
  });

  it('fetches all pages in parallel batches via paginateAll', async () => {
    // Arrange
    const fetchPage = jest.fn(async (page: number, pageSize: number) => ({
      data: [`item-${page}`],
      page,
      pageSize,
      total: 5,
    }));

    // Act
    const all = await paginateAll(fetchPage, 2, 2);

    // Assert: total 5 with pageSize 2 => 3 pages
    expect(all).toEqual(['item-1', 'item-2', 'item-3']);
    expect(fetchPage).toHaveBeenCalledTimes(3);

    // Default pageSize & concurrency
    const singlePage = await paginateAll(async () => ({ data: ['only'], page: 1, pageSize: 100, total: 1 }));
    expect(singlePage).toEqual(['only']);
  });
});
