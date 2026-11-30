import { useContext } from 'react';
import { StaffServicesContext } from './StaffServicesProvider';

export const useStaffServices = () => {
  const services = useContext(StaffServicesContext);
  if (!services) throw new Error('useStaffServices must be used within StaffServicesProvider');
  return services;
};
