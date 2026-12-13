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
    `rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
      isActive
        ? 'border-accent-primary/30 bg-accent-primary/10 text-accent-primary'
        : 'border-transparent text-ink-secondary hover:bg-elevated hover:text-ink-primary'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-stroke bg-canvas/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link
            to="/events"
            className="flex items-center gap-3 rounded-lg text-ink-primary transition-opacity hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
          >
            <BrandMark size="sm" />
            <span className="text-base font-bold tracking-tight sm:text-lg">
              Event Ticket Booking
            </span>
          </Link>

          <nav aria-label="Primary Navigation" className="hidden items-center gap-1 md:flex">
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

        <div className="hidden items-center gap-3 md:flex">
          {user && (
            <div className="flex items-center gap-2 rounded-full border border-stroke bg-surface px-3 py-1.5">
              <span className="text-xs font-semibold text-ink-primary">{user.name}</span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                  user.role === 'ADMIN'
                    ? 'border-accent-primary/35 bg-accent-primary/15 text-accent-primary'
                    : 'border-accent-secondary/35 bg-accent-secondary/15 text-accent-secondary'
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
          className="inline-flex items-center justify-center rounded-lg border border-stroke bg-surface p-2 text-ink-secondary transition-colors hover:border-accent-primary/50 hover:text-accent-primary md:hidden"
        >
          <span className="text-sm font-semibold">{mobileMenuOpen ? '✕' : '☰'}</span>
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-stroke bg-surface px-4 py-3 md:hidden">
          <nav aria-label="Mobile Navigation" className="flex flex-col gap-1">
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
            <div className="mt-3 flex items-center justify-between border-t border-stroke pt-3">
              <div>
                <p className="text-sm font-medium text-ink-primary">{user.name}</p>
                <p className="text-xs text-ink-secondary">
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
