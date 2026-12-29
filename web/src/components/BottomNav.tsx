'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, CalendarDays, Ticket, LifeBuoy, User } from 'lucide-react';

const TABS = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/bookings', label: 'Bookings', icon: CalendarDays },
  { href: '/coupons', label: 'Coupons', icon: Ticket },
  { href: '/support', label: 'Help', icon: LifeBuoy },
  { href: '/profile', label: 'Profile', icon: User },
] as const;

const TAB_PATHS = new Set<string>(TABS.map((t) => t.href));

export function BottomNav() {
  const pathname = usePathname();

  if (!TAB_PATHS.has(pathname)) {
    return null;
  }

  return (
    <nav
      aria-label="Mobile navigation"
      className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-neutral-200 bg-white/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto flex w-full md:max-w-[720px] items-center justify-around px-1">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={`flex min-h-[52px] min-w-[44px] flex-1 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] transition duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black rounded-xl ${
                active ? 'text-black font-semibold' : 'text-neutral-400 font-medium'
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={active ? 2 : 1.6} />
              <span className="truncate">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
