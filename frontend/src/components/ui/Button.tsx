import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'accent' | 'danger' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'btn-primary-ink font-semibold focus-visible:ring-accent-strong',
  secondary:
    'bg-surface text-ink-primary border border-stroke hover:bg-footer font-semibold focus-visible:ring-stroke disabled:opacity-45 disabled:hover:bg-surface',
  accent:
    'btn-accent-yellow font-semibold focus-visible:ring-stroke',
  danger:
    'bg-surface text-status-error border border-status-error hover:bg-status-error hover:text-ink-on-dark font-semibold focus-visible:ring-status-error disabled:opacity-45',
  ghost:
    'bg-transparent text-ink-secondary hover:bg-footer hover:text-ink-primary focus-visible:ring-stroke',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[36px] px-4 py-1.5 text-xs',
  md: 'min-h-[42px] px-5 py-2.5 text-sm',
  lg: 'min-h-[46px] px-7 py-3 text-sm sm:text-base',
};

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled,
  className = '',
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={Boolean(disabled || isLoading)}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas active:translate-y-px disabled:cursor-not-allowed disabled:active:translate-y-0 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {isLoading && (
        <span
          aria-hidden="true"
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      )}
      {children}
    </button>
  );
}
