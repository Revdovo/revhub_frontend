import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCustomerListPath, mapCustomerListResponse, mapCustomerDetail } from '../src/services/staff/adminCustomers.ts';

test('admin customer list targets real paginated customers and maps profiles', () => {
  assert.equal(buildCustomerListPath({ query: 'Linh', page: 2, pageSize: 10 }), '/admin/customers?page=2&pageSize=10&q=Linh');
  const result = mapCustomerListResponse({
    data: [{ id: 'customer-1', full_name: 'Linh Nguyen', phone: '0900000000', created_at: '2026-11-21T00:00:00Z' }],
    page: 2, pageSize: 10, total: 21,
  });
  assert.equal(result.page, 2);
  assert.equal(result.total, 21);
  assert.deepEqual(result.data[0], {
    id: 'customer-1', fullName: 'Linh Nguyen', phone: '0900000000', createdAt: '2026-11-21T00:00:00Z',
  });
});

test('admin customer detail maps profile and related orders', () => {
  const detail = mapCustomerDetail({
    id: 'customer-1', role: 'CUSTOMER', full_name: 'Linh Nguyen', phone: '0900000000', created_at: '2026-11-21T00:00:00Z',
    orders: [{ id: 'order-1', order_code: 'REV-1', status: 'COMPLETED', total_amount: 42000000, created_at: '2026-11-20T00:00:00Z' }],
  });
  assert.equal(detail.fullName, 'Linh Nguyen');
  assert.equal(detail.orders[0].orderCode, 'REV-1');
  assert.equal(detail.orders[0].totalAmount, 42000000);
});
