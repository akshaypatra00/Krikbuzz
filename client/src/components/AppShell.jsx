import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { Wordmark } from './Brand.jsx';
import { CricketLoader } from './CricketArt.jsx';
import { ViewerBadge } from './ViewerBadge.jsx';

const NAV_ITEMS = [
  { to: '/matches', label: 'Matches' },
  { to: '/news', label: 'News' },
  { to: '/profile', label: 'Profile' },
  { to: '/settings', label: 'Settings' },
];

export function AppShell({ children, viewers, wide = false }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const containerClass = wide ? 'max-w-[1380px]' : 'max-w-5xl';

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-dvh overflow-x-clip">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-lime focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-line/60 bg-pitch/90 backdrop-blur-md">
        <div className={`mx-auto flex w-full ${containerClass} items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-3.5`}>
          <Link to="/" className="rounded-full" aria-label="Krikbuzz home">
            <Wordmark />
          </Link>

          {user && (
            <nav className="hidden items-center gap-1.5 sm:flex" aria-label="Main navigation">
              {NAV_ITEMS.map((item) => {
                const active =
                  location.pathname === item.to ||
                  (item.to === '/matches' && location.pathname.startsWith('/matches'));
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-lime text-white'
                        : 'text-mist hover:bg-card hover:text-cream'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          )}

          {user && (
            <div className="flex items-center gap-2 sm:gap-3">
              <p className="hidden text-right md:block">
                <span className="block text-sm font-semibold text-cream">{user.name}</span>
                <span className="block text-xs uppercase tracking-wide text-mist">{user.role}</span>
              </p>
              <button
                type="button"
                onClick={logout}
                className="hidden rounded-full border border-line px-3.5 py-1.5 text-sm font-semibold text-cream transition hover:border-lime hover:text-lime sm:inline-flex"
              >
                Log out
              </button>
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                aria-expanded={menuOpen}
                aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card text-cream transition hover:border-lime hover:text-lime sm:hidden"
              >
                {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          )}
        </div>

        {user && menuOpen && (
          <div className="border-t border-line bg-card px-4 py-4 sm:hidden">
            <nav className="grid grid-cols-2 gap-2" aria-label="Mobile navigation">
              {NAV_ITEMS.map((item) => {
                const active =
                  location.pathname === item.to ||
                  (item.to === '/matches' && location.pathname.startsWith('/matches'));
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`rounded-2xl px-4 py-2.5 text-center text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-lime text-white'
                        : 'border border-line bg-pitch text-cream hover:border-lime'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
              <div>
                <p className="text-sm font-semibold text-cream">{user.name}</p>
                <p className="text-[11px] uppercase tracking-wide text-mist">{user.role}</p>
              </div>
              <button
                type="button"
                onClick={logout}
                className="rounded-full border border-line bg-pitch px-4 py-1.5 text-xs font-semibold text-cream hover:border-lime hover:text-lime"
              >
                Log out
              </button>
            </div>
          </div>
        )}
      </header>

      <main
        id="main"
        className={`mx-auto w-full ${containerClass} px-4 pt-5 pb-24 sm:px-6 ${
          wide ? 'sm:pb-12' : 'sm:pb-24'
        }`}
      >
        {children}
      </main>
      {user && <ViewerBadge count={viewers} />}
    </div>
  );
}

export function ScreenMessage({ title, detail, action, loading = false }) {
  if (loading) {
    return (
      <div className="mx-auto flex min-h-[50dvh] max-w-md items-center justify-center">
        <CricketLoader label={title} detail={detail} />
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[50dvh] max-w-md flex-col items-start justify-center gap-3" role="status">
      <h1 className="font-display text-3xl font-bold text-cream">{title}</h1>
      {detail && <p className="text-mist">{detail}</p>}
      {action}
    </div>
  );
}
