import React, { createContext, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { createApiCustomerServices } from './apiCustomerServices';
import type { CustomerServices } from './contracts';

const Context = createContext<CustomerServices | null>(null);
export const CustomerServicesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const app = useApp();
  const services = useMemo(() => createApiCustomerServices(app.language), [app.language]);
  return <Context.Provider value={services}>{children}</Context.Provider>;
};
export { Context as CustomerServicesContext };
