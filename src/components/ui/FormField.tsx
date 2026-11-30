import React from 'react';

interface FormFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
}

export const FormField: React.FC<FormFieldProps> = ({ label, hint, error, className = '', ...props }) => (
  <label className="block space-y-1.5">
    <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">{label}</span>
    <input
      {...props}
      aria-invalid={Boolean(error)}
      className={`min-h-11 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-brand-900 ${error ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-100' : 'border-slate-300'} ${className}`}
    />
    {error ? <span className="block text-xs font-medium text-rose-600">{error}</span> : hint ? <span className="block text-xs text-slate-500">{hint}</span> : null}
  </label>
);
