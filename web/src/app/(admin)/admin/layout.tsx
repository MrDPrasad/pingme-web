'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Layers,
  Tag,
  Percent,
  Megaphone,
  MapPin,
  Users,
  CalendarDays,
  Clock,
  Ticket,
  RotateCcw,
  LifeBuoy,
  Banknote,
  BarChart3,
  Settings,
  ShieldCheck,
  FileText,
  Menu,
  X,
  LogOut,
} from 'lucide-react';
import { isAdminRole, useAuth } from '@/lib/authContext';

const ADMIN_NAV = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/catalogue', label: 'Catalogue', icon: Layers },
  { href: '/admin/pricing', label: 'Pricing', icon: Tag },
  { href: '/admin/commission', label: 'Commission', icon: Percent },
  { href: '/admin/content', label: 'Posts & content', icon: Megaphone },
  { href: '/admin/zones', label: 'Zones', icon: MapPin },
  { href: '/admin/providers', label: 'Providers', icon: Users },
  { href: '/admin/customers', label: 'Customers', icon: Users },
  { href: '/admin/bookings', label: 'Bookings', icon: CalendarDays },
  { href: '/admin/unfilled', label: 'Unfilled queue', icon: Clock },
  { href: '/admin/coupons', label: 'Coupons', icon: Ticket },
  { href: '/admin/refunds', label: 'Refunds', icon: RotateCcw },
  { href: '/admin/support', label: 'Support', icon: LifeBuoy },
  { href: '/admin/payouts', label: 'Payouts', icon: Banknote },
  { href: '/admin/reports', label: 'Reports', icon: BarChart3 },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
  { href: '/admin/team', label: 'Team', icon: ShieldCheck },
  { href: '/admin/audit', label: 'Audit log', icon: FileText },
] as const;

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, role, totpVerified, loading, signOut } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isLoginRoute = pathname === '/admin/login';

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (loading || isLoginRoute) return;
    if (!user || !isAdminRole(role)) {
      router.replace('/admin/login');
    }
  }, [loading, user, role, isLoginRoute, router]);

  if (isLoginRoute) {
    return <div className="min-h-[100dvh] bg-white">{children}</div>;
  }

  if (loading) {
    return <div className="min-h-[100dvh] flex items-center justify-center text-sm text-neutral-500">Checking access…</div>;
  }

  if (!user || !isAdminRole(role)) {
    return null;
  }

  const requireTotpNotice = process.env.NEXT_PUBLIC_APP_ENV !== 'dev' && !totpVerified;

  return (
    <div className="min-h-[100dvh] bg-white lg:flex">
      {/* Mobile / Tablet header */}
      <header className="no-print lg:hidden sticky top-0 z-30 flex h-14 items-center justify-between border-b border-neutral-200 bg-white px-4">
        <button
          type="button"
          aria-label="Open admin menu"
          onClick={() => setDrawerOpen(true)}
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-black"
        >
          <Menu className="h-5 w-5" strokeWidth={1.8} />
        </button>
        <span className="text-xs font-bold tracking-[0.22em] text-black">PINGME ADMIN</span>
        <button
          type="button"
          aria-label="Sign out"
          onClick={signOut}
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-black"
        >
          <LogOut className="h-5 w-5" strokeWidth={1.8} />
        </button>
      </header>

      {/* Drawer overlay for phone/tablet */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setDrawerOpen(false)} />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white border-r border-neutral-200 overflow-y-auto">
            <div className="flex h-14 items-center justify-between border-b border-neutral-200 px-4">
              <span className="text-xs font-bold tracking-[0.22em] text-black">PINGME ADMIN</span>
              <button
                type="button"
                aria-label="Close admin menu"
                onClick={() => setDrawerOpen(false)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-black"
              >
                <X className="h-5 w-5" strokeWidth={1.8} />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {ADMIN_NAV.map(({ href, label, icon: Icon }) => {
                const active = pathname === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm ${
                      active ? 'bg-black text-white font-medium' : 'text-neutral-700 hover-surface'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={1.8} />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Persistent sidebar on laptop/desktop */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-neutral-200 lg:bg-white lg:sticky lg:top-0 lg:h-[100dvh]">
        <div className="flex h-16 items-center border-b border-neutral-200 px-5">
          <Link href="/admin" className="text-xs font-bold tracking-[0.22em] text-black">
            PINGME ADMIN
          </Link>
        </div>
        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {ADMIN_NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm ${
                  active ? 'bg-black text-white font-medium' : 'text-neutral-700 hover-surface'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.8} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-neutral-200 p-4 space-y-2">
          <p className="text-xs font-medium text-black truncate">{user.email}</p>
          <p className="text-[11px] uppercase tracking-wider text-neutral-500">{role.replace('_', ' ')}</p>
          <button
            type="button"
            onClick={signOut}
            className="mt-1 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 text-xs font-medium text-black"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.8} />
            Sign out
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
        {requireTotpNotice && (
          <div className="mb-6 rounded-2xl border border-black bg-neutral-50 p-4 text-sm text-black">
            TOTP two-factor authentication is required for production admin actions. Please enroll TOTP before editing records.
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
