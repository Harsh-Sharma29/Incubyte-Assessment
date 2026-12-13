import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { BrandMark } from '../ui/BrandMark';
import { Button } from '../ui/Button';

export function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setMobileMenuOpen(false);
    navigate('/login', { replace: true });
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-full border px-3.5 py-2 text-sm font-semibold transition-all ${
      isActive
        ? 'border-stroke bg-accent-primary text-ink-primary shadow-brutal-xs'
        : 'border-transparent text-ink-secondary hover:bg-footer hover:text-ink-primary'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-stroke bg-canvas/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-4 sm:gap-6">
          <Link
            to="/events"
            className="flex min-w-0 items-center gap-2.5 rounded-full text-ink-primary transition-opacity hover:opacity-85 focus:outline-none focus-visible:ring-2 focus-visible:ring-ink-primary sm:gap-3"
          >
            <BrandMark size="sm" />
            <span className="truncate font-heading text-base font-extrabold tracking-tight sm:text-lg">
              Event Ticket Booking
            </span>
          </Link>

          <nav aria-label="Primary Navigation" className="hidden items-center gap-1.5 md:flex">
            <NavLink to="/events" className={navLinkClass}>
              Events
            </NavLink>
            <NavLink to="/bookings" className={navLinkClass}>
              My Bookings
            </NavLink>
            {isAdmin && (
              <NavLink to="/admin/events" className={navLinkClass}>
                Admin Events
              </NavLink>
            )}
          </nav>
        </div>

        <div className="hidden shrink-0 items-center gap-3 md:flex">
          {user && (
            <div className="flex items-center gap-2 rounded-full border border-stroke bg-surface px-3 py-1.5 shadow-brutal-xs">
              <span className="max-w-[140px] truncate text-xs font-semibold text-ink-primary">
                {user.name}
              </span>
              <span
                className={`rounded border border-stroke px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-ink-primary ${
                  user.role === 'ADMIN' ? 'bg-accent-primary' : 'bg-accent-sky'
                }`}
              >
                {user.role}
              </span>
            </div>
          )}
          <Button variant="secondary" size="sm" onClick={handleLogout}>
            Sign out
          </Button>
        </div>

        <button
          type="button"
          aria-label="Toggle navigation menu"
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-stroke bg-surface text-ink-primary shadow-brutal-xs transition-colors hover:bg-accent-primary md:hidden"
        >
          <span className="text-sm font-bold">{mobileMenuOpen ? '✕' : '☰'}</span>
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-stroke bg-surface px-4 py-4 md:hidden">
          <nav aria-label="Mobile Navigation" className="flex flex-col gap-2">
            <NavLink
              to="/events"
              className={navLinkClass}
              onClick={() => setMobileMenuOpen(false)}
            >
              Events
            </NavLink>
            <NavLink
              to="/bookings"
              className={navLinkClass}
              onClick={() => setMobileMenuOpen(false)}
            >
              My Bookings
            </NavLink>
            {isAdmin && (
              <NavLink
                to="/admin/events"
                className={navLinkClass}
                onClick={() => setMobileMenuOpen(false)}
              >
                Admin Events
              </NavLink>
            )}
          </nav>
          {user && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-stroke-dashed pt-4">
              <div className="min-w-0">
                <p className="truncate font-heading text-sm font-bold text-ink-primary">
                  {user.name}
                </p>
                <p className="truncate text-xs text-ink-secondary">
                  {user.email} · {user.role}
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={handleLogout}>
                Sign out
              </Button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
