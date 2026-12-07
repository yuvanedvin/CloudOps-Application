import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';

import { useAuth } from '../../features/auth/useAuth';
import { initials, roleLabel } from '../../lib/format';
import type { Role } from '../../types';

type IconName = 'dashboard' | 'applications' | 'deployments' | 'approvals' | 'audit' | 'users';

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
  roles: Role[];
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/',
    label: 'Dashboard',
    icon: 'dashboard',
    end: true,
    roles: ['ADMIN', 'DEVELOPER', 'APPROVER'],
  },
  {
    to: '/applications',
    label: 'Applications',
    icon: 'applications',
    roles: ['ADMIN', 'DEVELOPER', 'APPROVER'],
  },
  {
    to: '/deployments',
    label: 'Deployments',
    icon: 'deployments',
    roles: ['ADMIN', 'DEVELOPER', 'APPROVER'],
  },
  { to: '/approvals', label: 'Approvals', icon: 'approvals', roles: ['ADMIN', 'APPROVER'] },
  { to: '/audit', label: 'Audit log', icon: 'audit', roles: ['ADMIN'] },
  { to: '/users', label: 'Users', icon: 'users', roles: ['ADMIN'] },
];

const PAGE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/applications': 'Applications',
  '/deployments': 'Deployments',
  '/approvals': 'Approvals',
  '/audit': 'Audit log',
  '/users': 'Users',
  '/profile': 'My profile',
};

function NavIcon({ name }: { name: IconName }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };

  switch (name) {
    case 'dashboard':
      return (
        <svg {...common}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case 'applications':
      return (
        <svg {...common}>
          <path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5v-9Z" />
          <path d="m4 7.5 8 4.5 8-4.5M12 12v9" />
        </svg>
      );
    case 'deployments':
      return (
        <svg {...common}>
          <path d="M12 3v12" />
          <path d="m7 10 5 5 5-5" />
          <path d="M5 20h14" />
        </svg>
      );
    case 'approvals':
      return (
        <svg {...common}>
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
      );
    case 'audit':
      return (
        <svg {...common}>
          <path d="M4 4h16v16H4z" />
          <path d="M8 8h8M8 12h8M8 16h5" />
        </svg>
      );
    case 'users':
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3" />
          <path d="M3 20a6 6 0 0 1 12 0" />
          <path d="M16 5a3 3 0 0 1 0 6M18 20a6 6 0 0 0-3-5.2" />
        </svg>
      );
  }
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  if (!user) {
    return null;
  }

  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const pageTitle =
    PAGE_TITLES[location.pathname] ??
    (location.pathname.startsWith('/applications/') ? 'Application details' : 'CloudOps');

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <span className="brand-mark">C</span>
          <span>CloudOps</span>
        </div>

        <nav className="nav" aria-label="Primary">
          {visibleItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
            >
              <NavIcon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <span className="sidebar-pill">Phase 0</span>
          <p>Deployment visibility, without the spreadsheet.</p>
        </div>
      </aside>

      {menuOpen && (
        <button
          className="sidebar-overlay"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <div className="main">
        <header className="topbar">
          <div className="topbar-title">
            <button
              className="icon-button menu-button"
              aria-label="Open navigation"
              onClick={() => setMenuOpen(true)}
            >
              <span />
              <span />
              <span />
            </button>
            <div>
              <p className="eyebrow">Workspace</p>
              <h2>{pageTitle}</h2>
            </div>
          </div>

          <div className="user-area">
            <div className="avatar" aria-hidden="true">
              {initials(user.name)}
            </div>
            <div className="user-copy">
              <strong>{user.name}</strong>
              <span>{roleLabel(user.role)}</span>
            </div>
            <Link className="btn btn-ghost btn-sm" to="/profile">
              My profile
            </Link>
            <button className="btn btn-ghost btn-sm" onClick={logout}>
              Sign out
            </button>
          </div>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
