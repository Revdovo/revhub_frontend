import { api } from '../apiClient';
import type { ChatProductCard } from '../../features/chatbot/xmlParser';

export interface StaffChatMessage { id: string; sender: 'CUSTOMER' | 'AI' | 'SELLER' | 'SYSTEM'; message: string; card: ChatProductCard | null; created_at: string; }
export interface StaffChatConversation { id: string; status: 'WAITING_FOR_SELLER' | 'HUMAN_ACTIVE'; assignedSellerId?: string; assignedSellerName?: string; createdAt: string; updatedAt: string; expiresAt: string; lastMessage?: StaffChatMessage; }
export interface StaffChatDetail extends Omit<StaffChatConversation, 'status'> { status: 'AI_ACTIVE' | 'WAITING_FOR_SELLER' | 'HUMAN_ACTIVE' | 'CLOSED'; messages: StaffChatMessage[]; }
export interface StaffChatProduct extends ChatProductCard { brand: string; category: string; }

export const staffChatServices = {
  list: () => api<StaffChatConversation[]>('/staff/chats'),
  detail: (id: string, after?: string) => api<StaffChatDetail>(`/staff/chats/${encodeURIComponent(id)}${after ? `?after=${encodeURIComponent(after)}` : ''}`),
  products: (query = '') => api<StaffChatProduct[]>(`/staff/chats/products${query ? `?q=${encodeURIComponent(query)}` : ''}`),
  claim: (id: string) => api<StaffChatDetail>(`/staff/chats/${encodeURIComponent(id)}/claim`, { method: 'POST' }),
  reply: (id: string, message: string) => api<StaffChatMessage>(`/staff/chats/${encodeURIComponent(id)}/messages`, { method: 'POST', body: JSON.stringify({ message }) }),
  sendProductCard: (id: string, productModelId: string) => api<StaffChatMessage>(`/staff/chats/${encodeURIComponent(id)}/product-card`, { method: 'POST', body: JSON.stringify({ productModelId }) }),
  returnToAi: (id: string) => api<{ id: string; status: 'AI_ACTIVE' }>(`/staff/chats/${encodeURIComponent(id)}/return-to-ai`, { method: 'POST' }),
  close: (id: string) => api<{ id: string; status: 'CLOSED' }>(`/staff/chats/${encodeURIComponent(id)}/close`, { method: 'POST' }),
};
