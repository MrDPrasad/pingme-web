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
      aria-label="Primary navigation"
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-neutral-200 bg-white/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto flex max-w-md items-center justify-around px-2">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={`flex min-h-[56px] min-w-[56px] flex-col items-center justify-center gap-1 px-2 py-2 text-[11px] transition duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black rounded-xl ${
                active ? 'text-black font-semibold' : 'text-neutral-400 font-medium'
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={active ? 2 : 1.6} />
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
