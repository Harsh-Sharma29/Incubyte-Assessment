import { NavLink } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';

export function Sidebar() {
  const { isAdmin } = useAuth();

  const itemClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center justify-between rounded-full border px-4 py-2.5 text-sm font-semibold transition-all ${
      isActive
        ? 'border-stroke bg-accent-primary text-ink-primary shadow-brutal-xs'
        : 'border-transparent text-ink-secondary hover:bg-surface-secondary hover:text-ink-primary'
    }`;

  return (
    <aside className="hidden w-60 shrink-0 lg:block">
      <div className="surface-card sticky top-20 rounded-2xl p-4 shadow-brutal-xs">
        <p className="px-3 pb-2.5 text-xs font-bold uppercase tracking-wider text-ink-secondary">
          Workspace
        </p>
        <nav aria-label="Dashboard Sidebar" className="flex flex-col gap-1.5">
          <NavLink to="/events" className={itemClass}>
            <span>Upcoming Events</span>
          </NavLink>
          <NavLink to="/bookings" className={itemClass}>
            <span>My Bookings</span>
          </NavLink>
          {isAdmin && (
            <NavLink to="/admin/events" className={itemClass}>
              <span>Manage Events</span>
            </NavLink>
          )}
        </nav>

        <div className="mt-5 border-t border-dashed border-stroke-dashed pt-4">
          <div className="rounded-xl border border-stroke bg-surface-secondary p-3">
            <span className="inline-block rounded border border-stroke bg-accent-butter px-2 py-0.5 text-[11px] font-bold text-ink-primary">
              Instant Lock
            </span>
            <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
              Every ticket booking and cancellation updates seat inventory atomically in PostgreSQL.
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}
