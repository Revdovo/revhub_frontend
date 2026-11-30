export interface CustomerPageFilters { query?: string; page?: number; pageSize?: number }
export interface AdminCustomerOrder {
  id: string;
  orderCode: string;
  status: OrderBooking['status'];
  totalAmount: number;
  createdAt: string;
}
export interface AdminCustomer {
  id: string;
  fullName: string;
  phone: string;
  createdAt: string;
}
export interface AdminCustomerDetail extends AdminCustomer { orders: AdminCustomerOrder[] }
export interface AdminCustomerPageResult {
  data: AdminCustomer[];
  page: number;
  pageSize: number;
  total: number;
}

type CustomerApiRow = { id: string; full_name?: string | null; phone?: string | null; created_at?: string | null };
type CustomerOrderApiRow = { id: string; order_code?: string | null; status?: string | null; total_amount?: number | string | null; created_at?: string | null };

const customerFrom = (row: CustomerApiRow): AdminCustomer => ({
  id: row.id,
  fullName: row.full_name ?? '',
  phone: row.phone ?? '',
  createdAt: row.created_at ?? '',
});

export function buildCustomerListPath(filters: CustomerPageFilters = {}): string {
  const query = new URLSearchParams();
  query.set('page', String(filters.page ?? 1));
  query.set('pageSize', String(filters.pageSize ?? 20));
  if (filters.query?.trim()) query.set('q', filters.query.trim());
  return `/admin/customers?${query}`;
}

export function mapCustomerListResponse(response: { data: CustomerApiRow[]; page: number; pageSize: number; total: number }): AdminCustomerPageResult {
  return { ...response, data: response.data.map(customerFrom) };
}

export function mapCustomerDetail(row: CustomerApiRow & { orders?: CustomerOrderApiRow[] | null }): AdminCustomerDetail {
  return {
    ...customerFrom(row),
    orders: (row.orders ?? []).map((order) => ({
      id: order.id,
      orderCode: order.order_code ?? '',
      status: (order.status ?? 'PENDING') as OrderBooking['status'],
      totalAmount: Number(order.total_amount ?? 0),
      createdAt: order.created_at ?? '',
    })),
  };
}
import type { OrderBooking } from '../../types';

