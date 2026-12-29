import React, { createContext, useCallback, useContext, useState, useEffect } from 'react';
import {
  UserRole,
  AppLanguage,
  MotorbikeModel,
  IndividualVehicle,
  OrderBooking,
  CrmTask,
  SystemConfig,
  VehicleReview,
  UserAccount,
  ActiveModal,
  StaffDemoData
} from '../types';
import { calculateOnTheRoadPrice, DEFAULT_SYSTEM_CONFIG } from '../utils/calc';
import { t, TranslationKey } from '../utils/translations';
import type { CartItem, CheckoutRequest } from '../services/customer/contracts';
import { api, authApi, type ApiUser } from '../services/apiClient';

interface AppContextType {
  currentUser: UserAccount | null;
  authReady: boolean;
  role: UserRole;
  acceptUser: (user: ApiUser) => void;
  reloadCurrentUser: () => Promise<void>;
  demoAccounts: UserAccount[];
  logout: () => void;

  language: AppLanguage;
  setLanguage: (l: AppLanguage) => void;
  isDarkMode: boolean;
  setIsDarkMode: (dark: boolean) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;

  models: MotorbikeModel[];
  setModels: React.Dispatch<React.SetStateAction<MotorbikeModel[]>>;
  inventory: IndividualVehicle[];
  setInventory: React.Dispatch<React.SetStateAction<IndividualVehicle[]>>;
  orders: OrderBooking[];
  setOrders: React.Dispatch<React.SetStateAction<OrderBooking[]>>;
  crmTasks: CrmTask[];
  reviews: VehicleReview[];
  systemConfig: SystemConfig;
  setSystemConfig: React.Dispatch<React.SetStateAction<SystemConfig>>;
  staffDemoData: StaffDemoData;
  setStaffDemoData: React.Dispatch<React.SetStateAction<StaffDemoData>>;


  selectedModelId: string | null;
  setSelectedModelId: (id: string | null) => void;
  
  activeModal: ActiveModal;
  setActiveModal: React.Dispatch<React.SetStateAction<ActiveModal>>;

  // Actions
  createOrder: (orderData: Partial<OrderBooking>) => OrderBooking;
  reserveVehicleVin: (vinId: string, customerName: string) => boolean;
  cancelVehicleVinHold: (vinId: string) => void;
  updateOrderStatus: (orderId: string, newStatus: OrderBooking['status']) => void;
  toggleFavoriteModel: (modelId: string) => void;
  favoriteModelIds: string[];
  setFavoriteModel: (modelId: string, saved: boolean) => void;
  cartItems: CartItem[];
  cartCount: number;
  refreshCartCount: () => Promise<void>;
  upsertCartItem: (item: CartItem) => void;
  removeCartItem: (modelId: string) => void;
  addReview: (review: Omit<VehicleReview, 'id' | 'date'>, orderId?: string) => void;
  completeTask: (taskId: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Default to Customer logged in
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [language, setLanguage] = useState<AppLanguage>(() => {
    try { return localStorage.getItem('revhub.language') === 'en' ? 'en' : 'vi'; } catch { return 'vi'; }
  });
  // MUST default to light mode when unset
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    try { return localStorage.getItem('revhub.theme') === 'dark'; } catch { return false; }
  });

  const [models, setModels] = useState<MotorbikeModel[]>([]);
  const [inventory, setInventory] = useState<IndividualVehicle[]>([]);
  const [orders, setOrders] = useState<OrderBooking[]>([]);

  const [crmTasks, setCrmTasks] = useState<CrmTask[]>([]);
  const [staffDemoData, setStaffDemoData] = useState<StaffDemoData>({ leads: [], followUpTasks: [], holds: [], staffAccounts: [], approvals: [], activity: [] });
  const [reviews, setReviews] = useState<VehicleReview[]>([]);
  const [systemConfig, setSystemConfig] = useState<SystemConfig>(DEFAULT_SYSTEM_CONFIG);
  
  const [selectedModelId, setSelectedModelId] = useState<string | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);

  const [favoriteModelIds, setFavoriteModelIds] = useState<string[]>([]);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartCount, setCartCount] = useState<number>(0);

  const role: UserRole = currentUser ? currentUser.role : 'GUEST';
  const demoAccounts: UserAccount[] = [];
  const resetUserState = useCallback(() => {
    setFavoriteModelIds([]);
    setCartItems([]);
    setCartCount(0);
    setOrders([]);
    setCrmTasks([]);
    setReviews([]);
    setSelectedModelId(null);
  }, []);
  const acceptUser = (user: ApiUser) => {
    setCurrentUser((prev) => {
      if (prev && prev.id !== user.id) resetUserState();
      return { id: user.id, email: user.email, role: user.role === 'CUSTOMER' ? 'CUST' : user.role === 'SELLER' ? 'SALE' : 'ADMIN', name: user.full_name, phone: user.phone, department: user.department ?? undefined };
    });
  };
  const reloadCurrentUser = async () => { try { acceptUser(await authApi.current()); } catch { setCurrentUser(null); resetUserState(); } };
  const logout = () => {
    setCurrentUser(null);
    resetUserState();
    void authApi.signOut().catch(() => undefined);
  };

  const refreshCartCount = useCallback(async () => {
    if (!currentUser || currentUser.role !== 'CUST') {
      setCartCount(0);
      return;
    }
    try {
      const rows = await api<Array<unknown>>('/customer/cart');
      setCartCount(Array.isArray(rows) ? rows.length : 0);
    } catch {
      // Keep existing count on transient network failure
    }
  }, [currentUser]);

  useEffect(() => {
    void refreshCartCount();
  }, [refreshCartCount]);

  useEffect(() => {
    const sync = () => { void refreshCartCount(); };
    const handleSessionExpired = () => {
      setCurrentUser(null);
      resetUserState();
    };
    window.addEventListener('focus', sync);
    window.addEventListener('storage', sync);
    window.addEventListener('revhub:session-expired', handleSessionExpired);
    return () => {
      window.removeEventListener('focus', sync);
      window.removeEventListener('storage', sync);
      window.removeEventListener('revhub:session-expired', handleSessionExpired);
    };
  }, [refreshCartCount, resetUserState]);

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      if (localStorage.getItem('revhub.auth.session')) await reloadCurrentUser();
      if (active) setAuthReady(true);
    };
    void restoreSession();
    return () => { active = false; };
  }, []);

  // Sync dark mode class & persist
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try { localStorage.setItem('revhub.theme', isDarkMode ? 'dark' : 'light'); } catch {}
  }, [isDarkMode]);

  useEffect(() => {
    document.documentElement.lang = language;
    try { localStorage.setItem('revhub.language', language); } catch {}
  }, [language]);

  const translate = (key: TranslationKey, vars?: Record<string, string | number>) => {
    return t(key, language, vars);
  };

  const toggleFavoriteModel = (modelId: string) => {
    setFavoriteModelIds((prev) =>
      prev.includes(modelId) ? prev.filter((id) => id !== modelId) : [...prev, modelId]
    );
  };
  const setFavoriteModel = (modelId: string, saved: boolean) => setFavoriteModelIds((items) => saved ? (items.includes(modelId) ? items : [...items, modelId]) : items.filter((id) => id !== modelId));
  const upsertCartItem = (item: CartItem) => setCartItems((items) => items.some((current) => current.modelId === item.modelId) ? items.map((current) => current.modelId === item.modelId ? item : current) : [...items, item]);
  const removeCartItem = (modelId: string) => setCartItems((items) => items.filter((item) => item.modelId !== modelId));

  const createOrder = (orderData: Partial<OrderBooking>): OrderBooking => {
    const model = models.find((m) => m.id === orderData.vehicleModelId) || models[0];
    const availableVehicle = inventory.find((vehicle) => vehicle.modelId === model.id && vehicle.status === 'AVAILABLE');
    const prices = calculateOnTheRoadPrice(model.basePrice, orderData.province || 'TP. Hồ Chí Minh', orderData.paperworkPackage || 'FULL');
    
    const newOrder: OrderBooking = {
      id: `ord-${Date.now()}`,
      orderCode: `REV-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`,
      userId: currentUser?.id || 'usr-demo-customer',
      userName: orderData.userName || currentUser?.name || 'Khách hàng Demo',
      userPhone: orderData.userPhone || currentUser?.phone || '0000000000',
      userCccd: orderData.userCccd ? String.fromCharCode(8226).repeat(6) + orderData.userCccd.slice(-4) : '************',
      province: orderData.province || 'TP. Hồ Chí Minh',
      deliveryAddress: orderData.deliveryAddress,
      vehicleModelId: model.id,
      vehicleModelName: model.name,
      vehicleImage: model.image,
      vinNumber: availableVehicle?.vinNumber,
      color: orderData.color || 'Xanh Đen',
      status: 'PENDING',
      deliveryMethod: orderData.deliveryMethod || 'STORE',
      paperworkPackage: orderData.paperworkPackage || 'FULL',
      basePrice: prices.basePrice,
      registrationFee: prices.registrationFee,
      licensePlateFee: prices.licensePlateFee,
      insuranceFee: prices.insuranceFee,
      deliveryFee: orderData.deliveryMethod === 'HOME' ? 300000 : 0,
      serviceFee: prices.serviceFee,
      totalPrice: prices.totalPrice + (orderData.deliveryMethod === 'HOME' ? 300000 : 0),
      depositAmount: systemConfig.minDepositAmount,
      createdAt: new Date().toLocaleDateString('vi-VN'),
      appointmentDate: orderData.appointmentDate || new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(Date.now() + 3 * 24 * 60 * 60 * 1000))
    };

    setOrders((prev) => [newOrder, ...prev]);

    if (availableVehicle) {
      setInventory((prev) => prev.map((vehicle) => vehicle.id === availableVehicle.id ? {
        ...vehicle,
        status: 'RESERVED',
        heldByUser: newOrder.userName,
        heldExpiresAt: new Date(Date.now() + systemConfig.reservationHoldHours * 3600 * 1000).toISOString()
      } : vehicle));
    }

    // Update model stock
    setModels((prev) =>
      prev.map((m) =>
        m.id === model.id
          ? { ...m, stockAvailable: Math.max(0, m.stockAvailable - 1), stockReserved: m.stockReserved + 1 }
          : m
      )
    );

    return newOrder;
  };

  const reserveVehicleVin = (vinId: string, customerName: string): boolean => {
    let success = false;
    setInventory((prev) =>
      prev.map((item) => {
        if (item.id === vinId && item.status === 'AVAILABLE') {
          success = true;
          return {
            ...item,
            status: 'RESERVED',
            heldByUser: customerName,
            heldExpiresAt: new Date(Date.now() + systemConfig.reservationHoldHours * 3600 * 1000).toISOString()
          };
        }
        return item;
      })
    );
    return success;
  };

  const cancelVehicleVinHold = (vinId: string) => {
    setInventory((prev) =>
      prev.map((item) => {
        if (item.id === vinId) {
          return {
            ...item,
            status: 'AVAILABLE',
            heldByUser: undefined,
            heldExpiresAt: undefined
          };
        }
        return item;
      })
    );
  };

  const updateOrderStatus = (orderId: string, newStatus: OrderBooking['status']) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
    );
  };

  const addReview = (reviewData: Omit<VehicleReview, 'id' | 'date'>, orderId?: string) => {
    const newReview: VehicleReview = {
      ...reviewData,
      id: `rev-${Date.now()}`,
      date: new Date().toLocaleDateString(language === 'en' ? 'en-US' : 'vi-VN'),
      lang: reviewData.lang || language
    };
    setReviews((prev) => [newReview, ...prev]);
    if (orderId) {
      setOrders((previous) => previous.map((order) => order.id === orderId ? { ...order, reviewSubmitted: true } : order));
    }
  };

  const completeTask = (taskId: string) => {
    setCrmTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: 'COMPLETED' } : t))
    );
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        authReady,
        role,
        demoAccounts,
        acceptUser,
        reloadCurrentUser,
        logout,
        language,
        setLanguage,
        isDarkMode,
        setIsDarkMode,
        t: translate,
        models,
        setModels,
        inventory,
        setInventory,
        orders,
        setOrders,
        crmTasks,
        reviews,
        systemConfig,
        setSystemConfig,
        staffDemoData,
        setStaffDemoData,
        selectedModelId,
        setSelectedModelId,
        activeModal,
        setActiveModal,
        createOrder,
        reserveVehicleVin,
        cancelVehicleVinHold,
        updateOrderStatus,
        toggleFavoriteModel,
        favoriteModelIds,
        setFavoriteModel,
        cartItems,
        cartCount,
        refreshCartCount,
        upsertCartItem,
        removeCartItem,
        addReview,
        completeTask
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
};
