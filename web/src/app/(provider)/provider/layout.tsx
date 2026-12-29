'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, CalendarClock, IndianRupee, Award, LifeBuoy } from 'lucide-react';

const PROVIDER_TABS = [
  { href: '/provider', label: 'Jobs', icon: LayoutDashboard },
  { href: '/provider/availability', label: 'Slots', icon: CalendarClock },
  { href: '/provider/earnings', label: 'Earnings', icon: IndianRupee },
  { href: '/provider/tier', label: 'Tier', icon: Award },
  { href: '/provider/support', label: 'Help', icon: LifeBuoy },
] as const;

export default function ProviderLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hideChrome = pathname === '/provider/login' || pathname === '/provider/onboarding';

  return (
    <div className="min-h-[100dvh] bg-white">
      {!hideChrome && (
        <header className="no-print hidden lg:block sticky top-0 z-30 border-b border-neutral-200 bg-white/95 backdrop-blur-sm">
          <div className="mx-auto flex h-16 max-w-[1024px] items-center justify-between px-6">
            <Link href="/provider" className="text-sm font-bold tracking-[0.22em] text-black">
              PINGME PRO
            </Link>
            <nav aria-label="Provider navigation" className="flex items-center gap-1">
              {PROVIDER_TABS.map(({ href, label }) => {
                const active = pathname === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`inline-flex min-h-[44px] items-center rounded-xl px-4 text-sm ${
                      active ? 'bg-neutral-100 font-semibold text-black' : 'font-medium text-neutral-500 hover-surface'
                    }`}
                  >
                    {label}
                  </Link>
                );
              })}
            </nav>
          </div>
        </header>
      )}

      <div className="mx-auto min-h-[100dvh] w-full max-w-[720px] lg:max-w-[1024px] pb-24 lg:pb-12 pt-[env(safe-area-inset-top)]">
        {children}
      </div>

      {!hideChrome && (
        <nav
          aria-label="Provider mobile navigation"
          className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-neutral-200 bg-white/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom)]"
        >
          <div className="mx-auto flex max-w-[720px] items-center justify-around px-1">
            {PROVIDER_TABS.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex min-h-[52px] min-w-[44px] flex-1 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] ${
                    active ? 'font-semibold text-black' : 'font-medium text-neutral-400'
                  }`}
                >
                  <Icon className="h-5 w-5" strokeWidth={active ? 2 : 1.6} />
                  <span className="truncate">{label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
