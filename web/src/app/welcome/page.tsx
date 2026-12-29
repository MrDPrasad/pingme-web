import { ButtonLink } from '@/components/ui';

export default function WelcomePage() {
  return (
    <main className="flex min-h-[calc(100vh-6rem)] flex-col justify-between px-5 pt-12 pb-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-black">
          PINGME
        </p>
        <h1 className="mt-8 text-3xl font-semibold tracking-tight text-black leading-tight">
          Home services in Puttur, booked in minutes.
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-neutral-500">
          Transparent pricing for home repairs, deep cleaning, and event beauty
          services across Puttur.
        </p>
      </div>

      <div className="space-y-3 pt-8">
        <ButtonLink href="/login" variant="primary">
          Get started
        </ButtonLink>
        <ButtonLink href="/qr" variant="secondary">
          Sign in from laptop
        </ButtonLink>
      </div>
    </main>
  );
}
