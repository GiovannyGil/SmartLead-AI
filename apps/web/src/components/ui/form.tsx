import * as React from 'react';
import { cn } from '@/lib/utils';

const controlClass =
  'w-full rounded-lg border border-white/10 bg-graphite-950/60 px-3 py-2 text-sm text-ink-100 placeholder:text-ink-500 transition-colors focus:border-signal-500/50 focus:outline-none disabled:cursor-not-allowed disabled:opacity-55';

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(function Input({ className, ...props }, ref) {
  return <input ref={ref} className={cn(controlClass, 'h-10', className)} {...props} />;
});

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, rows = 3, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      className={cn(controlClass, 'min-h-[80px] resize-y', className)}
      {...props}
    />
  );
});

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(function Select({ className, children, ...props }, ref) {
  return (
    <select
      ref={ref}
      className={cn(controlClass, 'h-10 appearance-none bg-[length:14px] pr-8', className)}
      {...props}
    >
      {children}
    </select>
  );
});

interface FieldProps {
  label: string;
  hint?: string;
  error?: string | null;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function Field({
  label,
  hint,
  error,
  required,
  className,
  children,
}: FieldProps) {
  return (
    <label className={cn('block space-y-1.5', className)}>
      <span className="flex items-center gap-1 text-xs font-medium text-ink-300">
        {label}
        {required ? (
          <span className="text-signal-400" aria-hidden="true">
            *
          </span>
        ) : null}
      </span>
      {children}
      {hint ? <span className="block text-xs leading-relaxed text-ink-500">{hint}</span> : null}
      {error ? (
        <span role="alert" className="block text-xs text-red-300">
          {error}
        </span>
      ) : null}
    </label>
  );
}

export function CheckboxField({
  label,
  description,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  description?: string;
}) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-start gap-2.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 text-sm transition-colors hover:border-white/10',
        props.disabled && 'cursor-not-allowed opacity-55',
        className,
      )}
    >
      <input
        type="checkbox"
        className="mt-0.5 size-4 shrink-0 accent-[#16c784]"
        {...props}
      />
      <span className="min-w-0">
        <span className="block font-medium text-ink-200">{label}</span>
        {description ? (
          <span className="mt-0.5 block text-xs leading-relaxed text-ink-500">
            {description}
          </span>
        ) : null}
      </span>
    </label>
  );
}
