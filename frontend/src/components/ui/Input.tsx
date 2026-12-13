import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  helperText?: string;
  rightAdornment?: ReactNode;
  shape?: 'rounded' | 'pill';
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    label,
    error,
    helperText,
    rightAdornment,
    shape = 'rounded',
    id,
    className = '',
    ...rest
  },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const shapeClasses =
    shape === 'pill' ? 'rounded-full px-5 py-2.5' : 'rounded-xl px-3.5 py-2.5';

  return (
    <div className="w-full">
      <label
        htmlFor={inputId}
        className="mb-1.5 block text-sm font-semibold text-ink-primary"
      >
        {label}
      </label>
      <div className="relative">
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`min-h-[44px] w-full border bg-surface text-base text-ink-primary transition-colors placeholder:text-ink-muted focus:outline-none focus:ring-2 sm:text-sm ${shapeClasses} ${
            rightAdornment ? 'pr-20' : ''
          } ${
            error
              ? 'border-status-error focus:border-status-error focus:ring-status-error/25'
              : 'border-stroke focus:border-ink-primary focus:ring-accent-primary/65'
          } disabled:cursor-not-allowed disabled:bg-surface-secondary disabled:opacity-60 ${className}`}
          {...rest}
        />
        {rightAdornment && (
          <div className="absolute inset-y-0 right-2 flex items-center">
            {rightAdornment}
          </div>
        )}
      </div>
      {error ? (
        <p id={errorId} className="mt-1.5 text-xs font-semibold text-status-error">
          {error}
        </p>
      ) : helperText ? (
        <p className="mt-1.5 text-xs text-ink-secondary">{helperText}</p>
      ) : null}
    </div>
  );
});
