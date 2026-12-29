'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Check, Copy, Search, Sparkles } from 'lucide-react';
import { CategoryDoc, ContentDoc, CouponDoc, ServiceDoc, paiseToInrString } from '@pingme/shared';
import {
  fetchActiveCoupons,
  fetchCustomerContent,
  fetchPublishedCatalogue,
  getSelectedZoneId,
} from '@/lib/repo';
import { Badge, SectionTitle, fieldInput } from '@/components/ui';
import { ServiceRow } from '@/components/ServiceRow';
import { Carousel } from '@/components/Carousel';
import { SkeletonList } from '@/components/Skeleton';

export default function HomePage() {
  const [categories, setCategories] = useState<CategoryDoc[]>([]);
  const [services, setServices] = useState<ServiceDoc[]>([]);
  const [banners, setBanners] = useState<ContentDoc[]>([]);
  const [coupons, setCoupons] = useState<CouponDoc[]>([]);
  const [zoneName, setZoneName] = useState('Puttur');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [copiedCode, setCopiedCode] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(searchInput.trim().toLowerCase()), 180);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    const zoneId = getSelectedZoneId();
    Promise.all([fetchPublishedCatalogue(), fetchCustomerContent(), fetchActiveCoupons()]).then(
      ([cat, content, activeCoupons]) => {
        if (!active) return;
        const zone = cat.zones.find((z) => z.id === zoneId) ?? cat.zones[0];
        if (zone) setZoneName(zone.name);
        const zoneServices = zone
          ? cat.services.filter(
              (s) =>
                zone.activeCategories.includes(s.category) &&
                (s.zones.length === 0 || s.zones.includes(zone.id))
            )
          : cat.services;
        setCategories(cat.categories);
        setServices(zoneServices);
        setBanners(content);
        setCoupons(activeCoupons);
        setLoading(false);
      }
    );
    return () => {
      active = false;
    };
  }, []);

  const searchResults = useMemo(() => {
    if (!debouncedQuery) return [];
    return services.filter(
      (s) =>
        s.name.toLowerCase().includes(debouncedQuery) ||
        s.desc.toLowerCase().includes(debouncedQuery)
    );
  }, [debouncedQuery, services]);

  const popularServices = useMemo(() => services.filter((s) => s.popular), [services]);

  function copyCoupon(code: string) {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode(''), 2000);
  }

  return (
    <main className="px-4 sm:px-6 pt-8 pb-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[13px] font-medium text-neutral-500">{zoneName}</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-black">
            What do you need today?
          </h1>
          <p className="mt-1.5 text-[15px] text-neutral-500">
            Verified local pros for repairs, cleaning, and events.
          </p>
        </div>

        <div className="relative w-full lg:max-w-sm">
          <label htmlFor="home-search" className="sr-only">
            Search services
          </label>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
            strokeWidth={1.8}
          />
          <input
            id="home-search"
            type="search"
            placeholder="Search plumbing, cleaning, makeup…"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className={`${fieldInput} pl-10`}
          />
        </div>
      </div>

      {/* Offers & Announcements Carousel */}
      {banners.length > 0 && !debouncedQuery && (
        <div className="mt-6">
          <Carousel
            items={banners}
            ariaLabel="Offers and announcements"
            renderItem={(idx) => {
              const b = banners[idx];
              return (
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-5">
                  <div className="flex items-start gap-4 min-w-0">
                    {b.imageUrl && (
                      <Image
                        src={b.imageUrl}
                        alt={b.title}
                        width={72}
                        height={72}
                        className="h-16 w-16 shrink-0 rounded-xl border border-neutral-200 object-cover grayscale"
                      />
                    )}
                    <div className="min-w-0">
                      <Badge solid={b.type === 'banner'}>
                        {b.type === 'banner' ? 'Offer' : 'Update'}
                      </Badge>
                      <p className="mt-2 text-base font-semibold text-black">{b.title}</p>
                      <p className="mt-1 text-[13px] text-neutral-600">{b.body}</p>
                    </div>
                  </div>
                  {b.ctaHref && b.ctaLabel && (
                    <Link
                      href={b.ctaHref}
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-black px-5 text-xs font-medium text-white"
                    >
                      {b.ctaLabel}
                    </Link>
                  )}
                </div>
              );
            }}
          />
        </div>
      )}

      {debouncedQuery ? (
        <>
          <SectionTitle>Search results</SectionTitle>
          {searchResults.length === 0 ? (
            <p className="text-[14px] text-neutral-500 py-4">
              No matching services found in your zone.
            </p>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 lg:gap-x-8">
              {searchResults.map((service) => (
                <ServiceRow key={service.id} service={service} />
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <SectionTitle>Categories</SectionTitle>
          {loading ? (
            <SkeletonList rows={3} />
          ) : categories.length === 0 ? (
            <div className="rounded-2xl border border-neutral-200 p-5 text-[14px] text-neutral-600">
              No published categories found yet. Connect Firebase and run{' '}
              <code className="font-mono text-xs bg-neutral-100 px-1.5 py-0.5 rounded">
                npm run seed
              </code>{' '}
              to populate the catalogue.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  href={`/services/${cat.id}`}
                  className="flex min-h-[72px] items-center justify-between rounded-2xl border border-neutral-200 bg-white p-4 transition duration-150 hover-border active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
                >
                  <div>
                    <p className="text-[15px] font-semibold text-black">{cat.name}</p>
                    <p className="mt-0.5 text-[13px] text-neutral-500">{cat.hint}</p>
                  </div>
                  <ArrowRight className="h-5 w-5 text-black shrink-0" strokeWidth={1.6} />
                </Link>
              ))}
            </div>
          )}

          {/* Active Coupons Offer Carousel */}
          {coupons.length > 0 && (
            <>
              <SectionTitle>Deals for you</SectionTitle>
              <Carousel
                items={coupons}
                ariaLabel="Available coupon offers"
                autoPlayMs={0}
                renderItem={(idx) => {
                  const c = coupons[idx];
                  const isCopied = copiedCode === c.code;
                  return (
                    <div className="flex items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-white p-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Sparkles className="h-4 w-4 text-black shrink-0" strokeWidth={1.8} />
                          <span className="font-mono text-sm font-semibold text-black">{c.code}</span>
                        </div>
                        <p className="mt-1 text-[13px] text-neutral-600 truncate">{c.description}</p>
                        <p className="mt-0.5 text-[12px] text-neutral-400">
                          Min order {paiseToInrString(c.minOrderPaise)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyCoupon(c.code)}
                        className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-neutral-300 px-3.5 text-xs font-medium text-black active:scale-95"
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5" strokeWidth={2} />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" strokeWidth={1.8} />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                }}
              />
            </>
          )}

          {popularServices.length > 0 && (
            <>
              <SectionTitle>Popular</SectionTitle>
              <div className="grid grid-cols-1 lg:grid-cols-2 lg:gap-x-8">
                {popularServices.map((service) => (
                  <ServiceRow key={service.id} service={service} />
                ))}
              </div>
            </>
          )}
        </>
      )}
    </main>
  );
}
