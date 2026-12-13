import { Button } from './Button';

export interface ErrorMessageProps {
  message: string;
  onRetry?: () => void;
}

export function ErrorMessage({ message, onRetry }: ErrorMessageProps) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-rose-500/35 bg-rose-950/35 px-4 py-3.5 text-sm text-rose-200 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="font-medium">{message}</p>
      {onRetry && (
        <Button
          variant="secondary"
          size="sm"
          onClick={onRetry}
          className="shrink-0 border-rose-400/40 text-rose-200 hover:border-rose-300 hover:bg-rose-500/20 hover:text-rose-100"
        >
          Try again
        </Button>
      )}
    </div>
  );
}
