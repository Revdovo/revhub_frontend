import type { ReactNode } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router';

import { useApp } from '../../../context/AppContext';
import { TRANSLATIONS } from '../../../utils/translations';
import type { UserRole } from '../../../types';

interface StaffRouteGuardProps {
  allowedRoles: UserRole[];
  children?: ReactNode;
}

export const StaffRouteGuard = ({
  allowedRoles,
  children,
}: StaffRouteGuardProps) => {
  const { role, language } = useApp();
  const location = useLocation();

  const isAuthorized = allowedRoles.includes(role);

  if (!isAuthorized) {
    if (role === 'CUST' || role === 'GUEST') {
      return <Navigate to="/staff" replace state={{ from: location.pathname }} />;
    }

    return (
      <main className="mx-auto grid min-h-[60vh] max-w-xl place-items-center px-5 py-12 text-center">
        <section>
          <h1 className="text-2xl font-bold">
            {TRANSLATIONS[language].staffAccessDeniedTitle}
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            {TRANSLATIONS[language].staffAccessDeniedBody}
          </p>
          <Link
            to="/staff"
            className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white"
          >
            {language === 'en' ? 'Open my workspace' : 'Về không gian của tôi'}
          </Link>
        </section>
      </main>
    );
  }

  return children ?? <Outlet />;
};
