import { NavLink } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';

export function Sidebar() {
  const { isAdmin } = useAuth();

  const itemClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-indigo-600 text-white shadow-sm'
        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <aside className="hidden w-56 shrink-0 lg:block">
      <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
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
