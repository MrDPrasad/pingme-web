'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, CalendarDays, Ticket, LifeBuoy, User, Bell } from 'lucide-react';
import { BottomNav } from './BottomNav';

const NAV_ITEMS = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/bookings', label: 'Bookings', icon: CalendarDays },
  { href: '/coupons', label: 'Coupons', icon: Ticket },
  { href: '/support', label: 'Help', icon: LifeBuoy },
  { href: '/profile', label: 'Profile', icon: User },
] as const;

const TOP_NAV_PATHS = new Set<string>([
  '/',
  '/bookings',
  '/coupons',
  '/support',
  '/profile',
  '/notifications',
  '/addresses',
]);

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith('/admin');
  const isProvider = pathname.startsWith('/provider');

  // Admin & Provider route groups render their own dedicated shells
  if (isAdmin || isProvider) {
    return <>{children}</>;
  }

  const showTopNav = TOP_NAV_PATHS.has(pathname) || pathname.startsWith('/services/') || pathname.startsWith('/service/') || pathname.startsWith('/book/') || pathname === '/checkout';

  return (
    <div className="min-h-[100dvh] bg-white">
      {showTopNav && (
        <header className="no-print sticky-app-header hidden lg:block sticky top-0 z-30 border-b border-neutral-200 bg-white/95 backdrop-blur-sm">
          <div className="mx-auto flex h-16 max-w-[1024px] xl:max-w-[1200px] items-center justify-between px-6">
            <Link href="/" className="text-sm font-bold tracking-[0.22em] text-black">
              PINGME
            </Link>
            <nav aria-label="Primary navigation" className="flex items-center gap-1">
              {NAV_ITEMS.map(({ href, label }) => {
                const active = pathname === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`inline-flex min-h-[44px] items-center rounded-xl px-4 text-sm transition hover-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black ${
                      active ? 'font-semibold text-black bg-neutral-100' : 'font-medium text-neutral-500'
                    }`}
                  >
                    {label}
                  </Link>
                );
              })}
              <Link
                href="/notifications"
                aria-label="Notifications"
                className="ml-2 inline-flex h-11 w-11 items-center justify-center rounded-xl text-black hover-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
              >
                <Bell className="h-5 w-5" strokeWidth={1.7} />
              </Link>
            </nav>
          </div>
        </header>
      )}

      <div className="mx-auto min-h-[100dvh] w-full bg-white pb-24 lg:pb-12 pt-[env(safe-area-inset-top)] md:max-w-[720px] lg:max-w-[1024px] xl:max-w-[1200px]">
        {children}
      </div>

      <BottomNav />
    </div>
  );
}
