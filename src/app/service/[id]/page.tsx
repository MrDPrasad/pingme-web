import Image from 'next/image';
import { getServiceById } from '@/lib/data';
import { inr } from '@/lib/pricing';
import { PageHeader } from '@/components/PageHeader';
import { ButtonLink, Row } from '@/components/ui';

const RESPONSE_BY_CATEGORY: Record<string, string> = {
  fix: 'Within 4 hours',
  beauty: 'Usually within 1 hour',
  home: 'Scheduled',
};

export default function ServiceDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const service = getServiceById(params.id);

  if (!service) {
    return (
      <>
        <PageHeader title="Service" />
        <main className="px-5 pt-8">
          <p className="text-[15px] text-neutral-500">Service not found.</p>
        </main>
      </>
    );
  }

  return (
    <>
      <PageHeader title={service.name} />
      <main className="px-5 pt-5 pb-8">
        <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100">
          <Image
            src={service.image}
            alt={service.name}
            width={800}
            height={600}
            className="aspect-[4/3] w-full object-cover grayscale"
          />
        </div>

        <p className="mt-4 text-[15px] text-neutral-500">{service.desc}</p>

        <div className="mt-6 border-b border-neutral-200 pb-5">
          <p className="text-3xl font-semibold tracking-tight text-black">
            {inr(service.price)}
          </p>
          <p className="mt-1 text-[13px] text-neutral-500">
            per {service.unit}, starting price
          </p>
        </div>

        <div className="mt-3 divide-y divide-neutral-100 border-b border-neutral-200">
          <Row
            label="Response"
            value={RESPONSE_BY_CATEGORY[service.cat] ?? 'Scheduled'}
          />
          <Row label="Cancellation" value="Free up to 6 hours before" />
        </div>

        <p className="mt-5 text-[15px] leading-relaxed text-black">
          {service.details}
        </p>

        <div className="mt-8">
          <ButtonLink href={`/book/${service.id}`} variant="primary">
            Book now
          </ButtonLink>
        </div>
      </main>
    </>
  );
}
