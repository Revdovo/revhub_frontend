import type { StaffDemoData } from '../types';

export const MOCK_STAFF_DATA: StaffDemoData = {
  leads: [
    { id: 'lead-demo-1', name: 'Nguyễn Minh An', phone: '0900000101', ownerSellerId: 'usr-demo-sales', status: 'ACTIVE', relatedOrderIds: ['ord-demo-101'], createdAt: '2026-09-20T08:30:00.000Z' },
    { id: 'lead-demo-2', name: 'Trần Hải Yến', phone: '0900000102', ownerSellerId: 'usr-demo-sales', status: 'ACTIVE', relatedOrderIds: [], createdAt: '2026-09-23T10:00:00.000Z' },
    { id: 'lead-demo-3', name: 'Lê Quốc Bảo', phone: '0900000103', ownerSellerId: 'usr-demo-admin', status: 'INVALID_PHONE', relatedOrderIds: [], createdAt: '2026-09-18T04:00:00.000Z' }
  ],
  followUpTasks: [
    { id: 'task-demo-1', leadId: 'lead-demo-1', ownerSellerId: 'usr-demo-sales', description: 'Follow up on paperwork and handover appointment', dueAt: '2026-09-27T09:00:00.000Z', status: 'PENDING', attempts: 0 },
    { id: 'task-demo-2', leadId: 'lead-demo-2', ownerSellerId: 'usr-demo-sales', description: 'Check whether the customer would like another showroom visit', dueAt: '2026-09-27T14:00:00.000Z', status: 'PENDING', attempts: 1, lastOutcome: 'NO_ANSWER' },
    { id: 'task-demo-3', leadId: 'lead-demo-3', ownerSellerId: 'usr-demo-admin', description: 'Review phone number reported as invalid', dueAt: '2026-09-27T08:00:00.000Z', status: 'PENDING', attempts: 0, lastOutcome: 'INVALID_PHONE' }
  ],
  holds: [],
  staffAccounts: [
    { account: { id: 'usr-demo-sales', email: 'sales@demo.revhub.local', name: 'Nhân viên Demo', role: 'SALE', phone: '0000000001', department: 'Bán hàng mô phỏng' }, status: 'ACTIVE', assignedLeadIds: ['lead-demo-1', 'lead-demo-2'] },
    { account: { id: 'usr-demo-admin', email: 'admin@demo.revhub.local', name: 'Quản trị Demo', role: 'ADMIN', phone: '0000000002', department: 'Quản trị mô phỏng' }, status: 'ACTIVE', assignedLeadIds: [] }
  ],
  approvals: [
    { id: 'approval-demo-1', sellerId: 'usr-demo-sales', leadId: 'lead-demo-2', type: 'DISCOUNT', requestedValue: 500000, reason: 'Customer requested a manager review of the listed offer.', status: 'PENDING', createdAt: new Date(Date.now() - 60_000).toISOString(), expiresAt: new Date(Date.now() + 9 * 60_000).toISOString() }
  ],
  activity: []
};
