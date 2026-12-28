import { getCategoryById, SERVICES } from '@/lib/data';
import { PageHeader } from '@/components/PageHeader';
import { ServiceRow } from '@/components/ServiceRow';
import { SectionTitle } from '@/components/ui';

export default function CategoryServicesPage({
  params,
}: {
  params: { cat: string };
}) {
  const category = getCategoryById(params.cat);

  if (!category) {
    return (
      <>
        <PageHeader title="Services" />
        <main className="px-5 pt-8">
          <p className="text-[15px] text-neutral-500">Category not found.</p>
        </main>
      </>
    );
  }

  const mainServices = SERVICES.filter(
    (s) => s.cat === category.id && !s.addon
  );
  const addonServices = SERVICES.filter(
    (s) => s.cat === category.id && s.addon
  );

  return (
    <>
      <PageHeader title={category.label} />
      <main className="px-5 pt-4 pb-8">
        <p className="text-[14px] text-neutral-500">{category.hint}</p>

        <div className="mt-4">
          {mainServices.map((service) => (
            <ServiceRow key={service.id} service={service} />
          ))}
        </div>

        {addonServices.length > 0 && (
          <>
            <SectionTitle>Add-ons</SectionTitle>
            <div>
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
