import { useEffect, useId, type ReactNode } from 'react';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  maxWidthClass?: string;
}

export function Modal({
  isOpen,
  onClose,
  title,
  children,
  maxWidthClass = 'max-w-lg',
}: ModalProps) {
  const titleId = useId();

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="smooth-scroll-area fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-ink-primary/50 p-3 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className={`smooth-scroll-area relative w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto rounded-2xl border border-stroke bg-surface p-5 shadow-panel sm:p-6`}
      >
        <div className="mb-5 flex items-start justify-between gap-4 border-b border-dashed border-stroke-dashed pb-3.5">
          <h2 id={titleId} className="font-heading text-lg font-bold tracking-tight text-ink-primary sm:text-xl">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-stroke bg-surface-secondary text-sm font-bold text-ink-primary transition-colors hover:bg-accent-primary focus:outline-none focus:ring-2 focus:ring-ink-primary"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
