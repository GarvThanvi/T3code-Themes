import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const base = 'inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-[10px] font-medium '
  + 'transition-[transform,background-color,border-color,color,opacity,box-shadow] duration-150 ease-out-strong '
  + 'active:not-disabled:scale-[.97] disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:shrink-0';

const variants = {
  primary: 'bg-ink text-bg shadow-[inset_0_1px_0_#ffffff26] hover:not-disabled:opacity-90',
  secondary: 'border border-line bg-surface text-ink shadow-card hover:not-disabled:border-line-strong hover:not-disabled:bg-surface-2',
  ghost: 'text-muted hover:not-disabled:bg-surface-2 hover:not-disabled:text-ink',
};

const sizes = {
  sm: 'h-9 px-3 text-[13px]',
  md: 'h-11 px-4 text-sm',
  icon: 'size-9',
};

export function button({ variant = 'secondary', size = 'md', className } = {}) {
  return cn(base, variants[variant], sizes[size], className);
}

export const container = 'mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8';
export const eyebrow = 'font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-muted';
export const field = 'w-full min-w-0 rounded-[10px] border border-line bg-surface px-3 text-sm text-ink shadow-card outline-none '
  + 'transition-[border-color,box-shadow] duration-150 placeholder:text-faint hover:border-line-strong '
  + 'focus-visible:border-accent focus-visible:shadow-[0_0_0_3px_var(--accent-soft)] focus-visible:outline-none';
