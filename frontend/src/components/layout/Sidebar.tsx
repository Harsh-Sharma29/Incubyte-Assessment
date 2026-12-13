import { NavLink } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';

export function Sidebar() {
  const { isAdmin } = useAuth();

  const itemClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-all ${
      isActive
        ? 'border-accent-primary/30 bg-accent-primary/10 text-accent-primary shadow-cyan-sm'
        : 'border-transparent text-ink-secondary hover:bg-elevated hover:text-ink-primary'
    }`;

  return (
    <aside className="hidden w-56 shrink-0 lg:block">
      <div className="surface-panel sticky top-20 rounded-2xl p-3">
        <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-ink-secondary/70">
          Workspace
        </p>
        <nav aria-label="Dashboard Sidebar" className="flex flex-col gap-1">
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
      </div>
    </aside>
  );
}
