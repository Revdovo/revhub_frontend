import type { UserAccount } from '../types'

export const MOCK_ACCOUNTS: UserAccount[] = [
  {
    id: 'usr-demo-customer',
    email: 'customer@demo.revhub.local',
    name: 'Khách hàng Demo',
    role: 'CUST',
    phone: '0000000000',
  },
  {
    id: 'usr-demo-sales',
    email: 'sales@demo.revhub.local',
    name: 'Nhân viên Demo',
    role: 'SALE',
    phone: '0000000001',
    department: 'Bán hàng mô phỏng',
  },
  {
    id: 'usr-demo-admin',
    email: 'admin@demo.revhub.local',
    name: 'Quản trị Demo',
    role: 'ADMIN',
    phone: '0000000002',
    department: 'Quản trị mô phỏng',
  },
]
