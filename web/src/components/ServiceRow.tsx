import Image from 'next/image';
import Link from 'next/link';
import { ServiceDoc, paiseToInrString } from '@pingme/shared';

export function ServiceRow({ service }: { service: ServiceDoc }) {
  return (
    <Link
      href={`/service/${service.id}`}
      className="flex min-h-[76px] items-center justify-between gap-3.5 border-b border-neutral-100 py-3.5 transition duration-150 hover-surface active:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
    >
      <Image
        src={service.image}
        alt={service.name}
        width={56}
        height={56}
        className="h-14 w-14 shrink-0 rounded-xl border border-neutral-200 bg-neutral-100 object-cover grayscale"
      />
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-medium text-black truncate">{service.name}</p>
        <p className="mt-0.5 text-[13px] text-neutral-500 truncate">{service.desc}</p>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-[15px] font-semibold text-black">{paiseToInrString(service.basePricePaise)}</p>
        <p className="text-[12px] text-neutral-400">per {service.unit}</p>
      </div>
    </Link>
  );
}
