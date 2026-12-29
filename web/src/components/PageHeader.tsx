'use client';

import { useRouter } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';

export function PageHeader({
  title,
  back = true,
  right,
}: {
  title: string;
  back?: boolean;
  right?: React.ReactNode;
}) {
  const router = useRouter();

  return (
    <header className="no-print sticky-app-header sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-neutral-100 bg-white/95 px-4 sm:px-5 backdrop-blur-sm pt-[env(safe-area-inset-top)]">
      <div className="flex min-w-0 items-center gap-2">
        {back && (
          <button
            type="button"
            onClick={() => router.back()}
            aria-label="Go back"
            className="-ml-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-black transition duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
          >
            <ChevronLeft className="h-5 w-5" strokeWidth={1.8} />
          </button>
        )}
        <h1 className="text-[17px] font-semibold tracking-tight text-black truncate">
          {title}
        </h1>
      </div>
      {right ? <div className="shrink-0">{right}</div> : null}
    </header>
  );
}
