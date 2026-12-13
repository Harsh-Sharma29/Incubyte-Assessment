import { Button } from './Button';

export interface ErrorMessageProps {
  message: string;
  onRetry?: () => void;
}

export function ErrorMessage({ message, onRetry }: ErrorMessageProps) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-status-error bg-rose-50 px-4 py-3.5 text-sm text-status-error sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="font-semibold">{message}</p>
      {onRetry && (
        <Button
          variant="danger"
          size="sm"
          onClick={onRetry}
          className="shrink-0"
        >
          Try again
        </Button>
      )}
    </div>
  );
}
