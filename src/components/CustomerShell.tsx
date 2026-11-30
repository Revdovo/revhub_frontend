import React from 'react';
import { Header } from './Header';
import { BottomNav } from './BottomNav';
import { LoginModal } from '../features/auth';
import { useApp } from '../context/AppContext';
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { ChatWidget } from '../features/chatbot/ChatWidget';

interface CustomerShellProps {
  children: React.ReactNode;
}

export const CustomerShell: React.FC<CustomerShellProps> = ({ children }) => {
  const { activeModal, setActiveModal, isDarkMode } = useApp();
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
      mainRef.current.focus({ preventScroll: true });
    }
  }, [location.pathname]);

  return (
    <div className={`flex h-dvh flex-col overflow-hidden font-sans antialiased ${isDarkMode ? 'dark bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      <Header />
      <main ref={mainRef} tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto pb-20 outline-none md:pb-0" id="main-content">
        {children}
      </main>
      <BottomNav />
      <ChatWidget />
      {activeModal === 'login' && <LoginModal onClose={() => setActiveModal(null)} />}
    </div>
  );
};
