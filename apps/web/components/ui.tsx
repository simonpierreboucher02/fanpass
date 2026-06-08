import { type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';

type Variant = 'primary' | 'ghost' | 'outline';

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none';
  const variants: Record<Variant, string> = {
    primary: 'bg-[var(--color-brand)] text-[var(--color-brand-fg)] hover:opacity-90',
    ghost: 'text-[var(--color-muted)] hover:text-[var(--color-fg)]',
    outline:
      'border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-2)]',
  };
  return <button className={`${base} ${variants[variant]} ${className}`} {...props} />;
}

export function Card({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] ${className}`}
    >
      {children}
    </div>
  );
}

export function Input({
  className = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-2)] px-3.5 py-2.5 text-sm outline-none placeholder:text-[var(--color-muted)] focus:border-[var(--color-brand)] ${className}`}
      {...props}
    />
  );
}

export function Badge({
  children,
  tone = 'default',
}: {
  children: ReactNode;
  tone?: 'default' | 'success' | 'warn' | 'muted';
}) {
  const tones = {
    default: 'bg-[var(--color-surface-2)] text-[var(--color-fg)]',
    success: 'bg-[color-mix(in_srgb,var(--color-accent)_18%,transparent)] text-[var(--color-accent)]',
    warn: 'bg-[color-mix(in_srgb,#f5a623_18%,transparent)] text-[#f5a623]',
    muted: 'bg-[var(--color-surface-2)] text-[var(--color-muted)]',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return (
    <label className="mb-1.5 block text-sm font-medium text-[var(--color-muted)]">
      {children}
    </label>
  );
}
