import { useContext } from 'react';
import { CustomerServicesContext } from './CustomerServicesProvider';
export const useCustomerServices = () => {
  const services = useContext(CustomerServicesContext);
  if (!services) throw new Error('CustomerServicesProvider is missing');
  return services;
};
