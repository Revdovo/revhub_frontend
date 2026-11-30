import React, { createContext, useEffect, useMemo } from 'react';
import { useLocation } from 'react-router';
import { useApp } from '../../context/AppContext';
import { createApiStaffServices } from './apiStaffServices';
import type { StaffServices } from './contracts';

export const StaffServicesContext = createContext<StaffServices | null>(null);

export const StaffServicesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const app = useApp();
  const location = useLocation();
  const services = useMemo(() => createApiStaffServices(app.language, app.role), [app.language, app.role]);
  useEffect(() => {
    const needsModels = /\/inventory|\/products|\/overview|\/incomplete-products/.test(location.pathname);
    if (!needsModels) return;
    let active = true;
    void services.products.list().then((models) => { if (active) app.setModels(models); }).catch(() => undefined);
    return () => { active = false; };
  }, [services, app.setModels, location.pathname]);
  return <StaffServicesContext.Provider value={services}>{children}</StaffServicesContext.Provider>;
};
