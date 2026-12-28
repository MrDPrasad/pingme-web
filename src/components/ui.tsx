import React from 'react';
import Link from 'next/link';

export const btnPrimary =
  'w-full inline-flex items-center justify-center bg-black text-white rounded-xl py-3.5 px-4 text-sm font-medium transition duration-150 active:scale-[0.99] disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 min-h-[44px]';

export const btnSecondary =
  'w-full inline-flex items-center justify-center bg-white text-black border border-neutral-300 rounded-xl py-3.5 px-4 text-sm font-medium transition duration-150 active:scale-[0.99] disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 min-h-[44px]';

export const fieldInput =
  'w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-[15px] text-black placeholder:text-neutral-400 transition duration-150 focus:border-black focus:outline-none min-h-[44px]';

export const fieldLabel = 'block text-sm font-medium text-black mb-1.5';

export function Card({
  children,
  onClick,
  className = '',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`w-full text-left rounded-2xl border border-neutral-200 bg-white p-4 transition duration-150 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black ${className}`}
      >
        {children}
      </button>
    );
  }
  return (
    <div className={`rounded-2xl border border-neutral-200 bg-white p-4 ${className}`}>
      {children}
    </div>
  );
}

export function Badge({
  children,
  solid = false,
}: {
  children: React.ReactNode;
  solid?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${
        solid
          ? 'bg-black text-white'
          : 'border border-neutral-300 bg-white text-black'
      }`}
    >
      {children}
    </span>
  );
}

export function SectionTitle({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <h2
      className={`text-[11px] uppercase tracking-widest font-semibold text-neutral-500 mt-8 mb-3 ${className}`}
    >
      {children}
    </h2>
  );
}

export function Row({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <span className={strong ? 'text-[15px] font-semibold text-black' : 'text-[15px] text-neutral-500'}>
        {label}
      </span>
      <span className={strong ? 'text-[15px] font-semibold text-black' : 'text-[15px] font-medium text-black'}>
        {value}
      </span>
    </div>
  );
}

export function ButtonLink({
  href,
  children,
  variant = 'primary',
  className = '',
}: {
  href: string;
  children: React.ReactNode;
  variant?: 'primary' | 'secondary';
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={`${variant === 'primary' ? btnPrimary : btnSecondary} ${className}`}
    >
      {children}
    </Link>
  );
}

export function Toggle({
  checked,
  onChange,
  disabled = false,
  id,
  ariaLabel,
}: {
  checked: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  ariaLabel?: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => !disabled && onChange?.(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 ${
        checked ? 'bg-black border-black' : 'bg-white border-neutral-300'
      } ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer active:scale-[0.98]'}`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full transition duration-150 ${
          checked ? 'translate-x-6 bg-white' : 'translate-x-1 bg-black'
        }`}
      />
    </button>
  );
}
