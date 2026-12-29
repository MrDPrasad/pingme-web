'use client';

import { useEffect, useState } from 'react';
import { CategoryDoc, ServiceDoc } from '@pingme/shared';
import { fetchPublishedCatalogue, getSelectedZoneId } from '@/lib/repo';
import { PageHeader } from '@/components/PageHeader';
import { ServiceRow } from '@/components/ServiceRow';
import { SectionTitle } from '@/components/ui';

export default function CategoryServicesPage({
  params,
}: {
  params: { cat: string };
}) {
  const [category, setCategory] = useState<CategoryDoc | null>(null);
  const [services, setServices] = useState<ServiceDoc[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const zoneId = getSelectedZoneId();
    fetchPublishedCatalogue().then((cat) => {
      const foundCat = cat.categories.find((c) => c.id === params.cat) ?? null;
      const zone = cat.zones.find((z) => z.id === zoneId) ?? cat.zones[0];
      const filtered = cat.services.filter((s) => {
        if (s.category !== params.cat) return false;
        if (zone && !zone.activeCategories.includes(s.category)) return false;
        if (zone && s.zones.length > 0 && !s.zones.includes(zone.id)) return false;
        return true;
      });
      setCategory(foundCat);
      setServices(filtered);
      setLoading(false);
    });
  }, [params.cat]);

  if (loading) {
    return (
      <>
        <PageHeader title="Services" />
        <main className="px-4 sm:px-6 pt-6 text-[14px] text-neutral-500">Loading…</main>
      </>
    );
  }

  if (!category) {
    return (
      <>
        <PageHeader title="Services" />
        <main className="px-4 sm:px-6 pt-8">
          <p className="text-[15px] text-neutral-500">Category not found.</p>
        </main>
      </>
    );
  }

  const mainServices = services.filter((s) => !s.isAddon);
  const addonServices = services.filter((s) => s.isAddon);

  return (
    <>
      <PageHeader title={category.name} />
      <main className="px-4 sm:px-6 pt-4 pb-8">
        <p className="text-[14px] text-neutral-500">{category.hint}</p>

        {mainServices.length === 0 ? (
          <p className="mt-6 text-[14px] text-neutral-500">
            No services are currently available in your zone for this category.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 lg:gap-x-8">
            {mainServices.map((service) => (
              <ServiceRow key={service.id} service={service} />
            ))}
          </div>
        )}

        {addonServices.length > 0 && (
          <>
            <SectionTitle>Add-ons</SectionTitle>
            <div className="grid grid-cols-1 lg:grid-cols-2 lg:gap-x-8">
              {addonServices.map((service) => (
                <ServiceRow key={service.id} service={service} />
              ))}
            </div>
          </>
        )}
      </main>
    </>
  );
}
