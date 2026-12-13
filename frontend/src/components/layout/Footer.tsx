export function Footer() {
  return (
    <footer className="border-t border-stroke bg-footer py-6 text-center text-xs text-ink-secondary">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 sm:flex-row sm:px-6 lg:px-8">
        <span className="font-heading font-bold text-ink-primary">
          Event Ticket Booking System
        </span>
        <span>Real-time seat inventory protected by PostgreSQL transactions</span>
      </div>
    </footer>
  );
}
