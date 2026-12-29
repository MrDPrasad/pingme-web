'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { CategoryDoc, ServiceDoc, getTodayIsoDate, paiseToInrString } from '@pingme/shared';
import { fetchAppConfig, fetchPublishedCatalogue, getSelectedZoneId, getServerQuote } from '@/lib/repo';
import { PageHeader } from '@/components/PageHeader';
import { ButtonLink, Row } from '@/components/ui';

export default function ServiceDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const [service, setService] = useState<ServiceDoc | null>(null);
  const [category, setCategory] = useState<CategoryDoc | null>(null);
  const [quotedPaise, setQuotedPaise] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const zoneId = getSelectedZoneId();
    Promise.all([fetchPublishedCatalogue(), fetchAppConfig()]).then(async ([cat, cfg]) => {
      const svc = cat.services.find((s) => s.id === params.id) ?? null;
      setService(svc);
      if (svc) {
        setCategory(cat.categories.find((c) => c.id === svc.category) ?? null);
        try {
          const quote = await getServerQuote({
            serviceId: svc.id,
            qty: svc.minQty,
            addonIds: [],
            date: getTodayIsoDate(),
            slot: cfg?.slots?.[0] ?? '9 AM – 12 PM',
            zoneId,
          });
          setQuotedPaise(quote.totalPaise);
        } catch {
          setQuotedPaise(null);
        }
      }
      setLoading(false);
    });
  }, [params.id]);

  if (loading) {
    return (
      <>
        <PageHeader title="Service" />
        <main className="px-4 sm:px-6 pt-8 text-[14px] text-neutral-500">Loading…</main>
      </>
    );
  }

  if (!service) {
    return (
      <>
        <PageHeader title="Service" />
        <main className="px-4 sm:px-6 pt-8">
          <p className="text-[15px] text-neutral-500">Service not found.</p>
        </main>
      </>
    );
  }

  const displayPaise = quotedPaise ?? service.basePricePaise;
  const priceLabel = quotedPaise !== null
    ? `per ${service.unit}, server quote`
    : `from · per ${service.unit}`;

  return (
    <>
      <PageHeader title={service.name} />
      <main className="px-4 sm:px-6 pt-5 pb-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-10">
          <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100">
            <Image
              src={service.image}
              alt={service.name}
              width={800}
              height={600}
              className="aspect-[4/3] w-full object-cover grayscale"
            />
          </div>

          <div>
            <p className="text-[15px] text-neutral-500">{service.desc}</p>

            <div className="mt-6 border-b border-neutral-200 pb-5">
              <p className="text-3xl font-semibold tracking-tight text-black">
                {paiseToInrString(displayPaise)}
              </p>
              <p className="mt-1 text-[13px] text-neutral-500">{priceLabel}</p>
            </div>

            <div className="mt-3 divide-y divide-neutral-100 border-b border-neutral-200">
              <Row label="Response" value={category?.responseLabel ?? 'Scheduled'} />
              <Row label="Duration" value={`${service.durationMinutes} min`} />
              <Row label="Quantity" value={`${service.minQty}–${service.maxQty}`} />
            </div>

            <p className="mt-5 text-[15px] leading-relaxed text-black">{service.details}</p>

            <div className="mt-8">
              <ButtonLink href={`/book/${service.id}`} variant="primary">
                Book now
              </ButtonLink>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
