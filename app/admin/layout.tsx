'use client';

import { useAuth } from '@/lib/auth';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import EsnLogo from '@/components/EsnLogo';
import { useEscapeKey } from '@/lib/useEscapeKey';
import { FeedbackProvider } from './_components/FeedbackProvider';
import {
  LayoutDashboard, Globe, Dumbbell, Users, Shuffle, CalendarDays, LogOut, ChevronRight, Trophy, Menu, X,
  ScrollText,
} from 'lucide-react';

const NAV = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/edition', label: 'Edition', icon: Globe },
  { href: '/admin/sports', label: 'Sports', icon: Dumbbell },
  { href: '/admin/sections', label: 'Sections', icon: Users },
  { href: '/admin/draw', label: 'Draw', icon: Shuffle },
  { href: '/admin/matches', label: 'Matches', icon: CalendarDays },
  { href: '/admin/standings', label: 'Standings', icon: Trophy },
  { href: '/admin/audit', label: 'Audit Log', icon: ScrollText },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <FeedbackProvider>
      <AdminShell>{children}</AdminShell>
    </FeedbackProvider>
  );
}

function AdminShell({ children }: { children: React.ReactNode }) {
  const { user, loading, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user && pathname !== '/admin/login') {
      router.replace('/admin/login');
    }
  }, [user, loading, pathname, router]);

  // Close the mobile drawer on navigation — adjust during render (keyed on pathname)
  // rather than a useEffect, so the compiler can optimize.
  const [drawerPath, setDrawerPath] = useState(pathname);
  if (pathname !== drawerPath) {
    setDrawerPath(pathname);
    setDrawerOpen(false);
  }

  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [drawerOpen]);

  useEscapeKey(drawerOpen, () => setDrawerOpen(false));

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <div style={{ color: 'var(--neg-grey)' }}>Loading…</div>
      </div>
    );
  }

  // On the login page, render children directly (login has its own full-screen layout)
  if (pathname === '/admin/login') {
    return <>{children}</>;
  }

  if (!user) return null;

  function handleSignOut() {
    signOut();
    router.replace('/admin/login');
  }

  function renderNav() {
    return (
      <>
        <div style={{
          padding: '24px 20px',
          borderBottom: '1px solid color-mix(in srgb, var(--neg-white) 8%, transparent)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 10,
        }}>
          <div>
            <div style={{ marginBottom: 12 }}><EsnLogo height={32} variant="dark" /></div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
              <span style={{ display: 'inline-flex', background: 'var(--neg-white)', borderRadius: 'var(--radius-sm)', padding: 3 }}>
                <Image src="/logo.png" alt="NEG" width={32} height={32} style={{ objectFit: 'contain' }} />
              </span>
              <span style={{ fontWeight: 800, color: 'var(--neg-white)', fontSize: '0.9rem' }}>NEG Admin</span>
            </div>
            <div style={{ fontSize: '0.8125rem', color: 'color-mix(in srgb, var(--neg-white) 75%, transparent)', marginTop: 4 }}>
              {user?.email}
            </div>
          </div>
          <button
            className="admin-mobile-menu-btn"
            aria-label="Close navigation"
            onClick={() => setDrawerOpen(false)}
            style={{
              borderColor: 'color-mix(in srgb, var(--neg-white) 25%, transparent)',
              background: 'color-mix(in srgb, var(--neg-white) 8%, transparent)',
              color: 'var(--neg-white)',
            }}
          >
            <X size={16} />
          </button>
        </div>

        <div className="esn-bar" />

        <nav style={{ flex: 1, padding: '16px 12px' }}>
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setDrawerOpen(false)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  minHeight: 'var(--tap)',
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  marginBottom: 8,
                  fontWeight: active ? 600 : 400,
                  fontSize: '0.9rem',
                  color: active ? 'var(--neg-white)' : 'color-mix(in srgb, var(--neg-white) 80%, transparent)',
                  background: active ? 'color-mix(in srgb, var(--neg-white) 10%, transparent)' : 'transparent',
                  textDecoration: 'none',
                  transition: 'background 0.15s, color 0.15s',
                }}
              >
                <Icon size={16} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div style={{ padding: '16px 12px', borderTop: '1px solid color-mix(in srgb, var(--neg-white) 8%, transparent)' }}>
          <button
            onClick={handleSignOut}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              minHeight: 'var(--tap)',
              padding: '10px 12px',
              borderRadius: 'var(--radius-sm)',
              fontWeight: 400,
              fontSize: '0.9rem',
              color: 'color-mix(in srgb, var(--neg-white) 75%, transparent)',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              width: '100%',
              transition: 'color 0.15s',
            }}
            onMouseEnter={(e) => ((e.currentTarget as HTMLButtonElement).style.color = 'var(--neg-white)')}
            onMouseLeave={(e) => ((e.currentTarget as HTMLButtonElement).style.color = 'color-mix(in srgb, var(--neg-white) 75%, transparent)')}
          >
            <LogOut size={16} />
            Sign out
          </button>
        </div>
      </>
    );
  }

  return (
    <div className="admin-shell">
      {drawerOpen && <div className="admin-sidebar-backdrop" onClick={() => setDrawerOpen(false)} />}
      <aside className={`admin-sidebar ${drawerOpen ? 'is-open' : ''}`}>
        {renderNav()}
      </aside>

      {/* Main */}
      <main className="admin-main">
        {/* Top bar */}
        <div className="admin-topbar">
          <button className="admin-mobile-menu-btn" aria-label="Open navigation" onClick={() => setDrawerOpen(true)}>
            <Menu size={16} />
          </button>
          <Link href="/admin" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: 'var(--tap)', minHeight: 'var(--tap)', color: 'var(--neg-grey)', textDecoration: 'none' }}>Admin</Link>
          {pathname !== '/admin' && (
            <>
              <ChevronRight size={14} />
              <span style={{ color: 'var(--neg-dark)', fontWeight: 600 }}>
                {NAV.find((n) => n.href === pathname)?.label ?? 'Page'}
              </span>
            </>
          )}
        </div>
        <div className="admin-content">
          {children}
        </div>
      </main>
    </div>
  );
}
