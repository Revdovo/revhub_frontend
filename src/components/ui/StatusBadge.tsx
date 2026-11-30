import React from 'react';

type StatusTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

interface StatusBadgeProps {
  tone?: StatusTone;
  children: React.ReactNode;
}

const tones: Record<StatusTone, string> = {
  neutral: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  info: 'bg-sky-50 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
  success: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  warning: 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  danger: 'bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ tone = 'neutral', children }) => (
  <span className={`inline-flex min-h-7 items-center rounded-full px-2.5 py-1 text-xs font-semibold ${tones[tone]}`}>
    {children}
  </span>
);
