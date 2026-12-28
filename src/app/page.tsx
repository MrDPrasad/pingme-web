import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { CATEGORIES, SERVICES } from '@/lib/data';
import { SectionTitle } from '@/components/ui';
import { ServiceRow } from '@/components/ServiceRow';

export default function HomePage() {
  const popularServices = SERVICES.filter((s) => s.popular);

  return (
    <main className="px-5 pt-8 pb-6">
      <p className="text-[13px] font-medium text-neutral-500">Puttur</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight text-black">
        What do you need today?
      </h1>
      <p className="mt-1.5 text-[15px] text-neutral-500">
        Verified local pros for repairs, cleaning, and events.
      </p>

      <SectionTitle>Categories</SectionTitle>
      <div className="space-y-3">
        {CATEGORIES.map((cat) => (
          <Link
            key={cat.id}
            href={`/services/${cat.id}`}
            className="flex min-h-[68px] items-center justify-between rounded-2xl border border-neutral-200 bg-white p-4 transition duration-150 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
          >
            <div>
              <p className="text-[15px] font-semibold text-black">{cat.label}</p>
              <p className="mt-0.5 text-[13px] text-neutral-500">{cat.hint}</p>
            </div>
            <ArrowRight className="h-5 w-5 text-black shrink-0" strokeWidth={1.6} />
          </Link>
        ))}
      </div>

      <SectionTitle>Popular</SectionTitle>
      <div>
        {popularServices.map((service) => (
          <ServiceRow key={service.id} service={service} />
        ))}
      </div>
    </main>
  );
}
