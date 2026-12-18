import React, { createContext, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { createApiCustomerServices } from './apiCustomerServices';
import type { CustomerServices } from './contracts';

const Context = createContext<CustomerServices | null>(null);

export const CustomerServicesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { language, refreshCartCount } = useApp();

  const services = useMemo<CustomerServices>(() => {
    const base = createApiCustomerServices(language);
    return {
      ...base,
      cart: {
        ...base.cart,
        upsert: async (item) => {
          const result = await base.cart.upsert(item);
          void refreshCartCount();
          return result;
        },
        remove: async (modelId) => {
          const result = await base.cart.remove(modelId);
          void refreshCartCount();
          return result;
        },
      },
      checkout: {
        ...base.checkout,
        submit: async (request) => {
          const result = await base.checkout.submit(request);
          void refreshCartCount();
          return result;
        },
      },
    };
  }, [language, refreshCartCount]);

  return <Context.Provider value={services}>{children}</Context.Provider>;
};

export { Context as CustomerServicesContext };
