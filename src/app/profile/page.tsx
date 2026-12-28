import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { ButtonLink, SectionTitle } from '@/components/ui';

const ACCOUNT_LINKS = [
  { href: '/addresses', label: 'Saved addresses' },
  { href: '/coupons', label: 'Coupons' },
  { href: '/support', label: 'Help and support' },
  { href: '/privacy', label: 'Privacy and consent' },
];

export default function ProfilePage() {
  return (
    <main className="px-5 pt-8 pb-6">
      <div className="flex items-center gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-black text-lg font-semibold text-white">
          D
        </div>
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-black">
            Durga
          </h1>
          <p className="mt-0.5 text-[14px] text-neutral-500">
            +91 ••••• •3210
          </p>
        </div>
      </div>

      <SectionTitle>Account</SectionTitle>
      <div className="divide-y divide-neutral-100 border-t border-b border-neutral-100">
        {ACCOUNT_LINKS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="flex min-h-[52px] items-center justify-between py-3 transition duration-150 active:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
          >
            <span className="text-[15px] font-medium text-black">
              {item.label}
            </span>
            <ChevronRight className="h-5 w-5 text-neutral-400" strokeWidth={1.6} />
          </Link>
        ))}
      </div>

      <div className="mt-8">
        <ButtonLink href="/welcome" variant="secondary">
          Sign out
        </ButtonLink>
      </div>
    </main>
  );
}
