import { Link } from 'react-router';

import { useApp } from '../../../context/AppContext';
import { TRANSLATIONS } from '../../../utils/translations';

export const StaffNotFoundPage = () => {
  const { language, role } = useApp();

  const destination =
    role === 'ADMIN' ? '/staff/admin/overview' : '/staff/seller/today';

  return (
    <main className="mx-auto grid min-h-[65vh] max-w-xl place-items-center px-5 py-12 text-center">
      <section>
        <p className="text-sm font-bold uppercase tracking-[.16em] text-blue-700">
          404
        </p>

        <h1 className="mt-2 text-2xl font-bold">
          {TRANSLATIONS[language].staffNotFoundTitle}
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          {TRANSLATIONS[language].staffNotFoundBody}
        </p>

        <Link
          to={destination}
          className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white"
        >
          {language === 'en' ? 'Back to workspace' : 'Về bàn làm việc'}
        </Link>
      </section>
    </main>
  );
};