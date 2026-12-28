import { PageHeader } from '@/components/PageHeader';

// TODO(backend): The real QR will come from a signed, single-use server token.
const QR_PATTERN = [
  1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1,
  1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1,
  1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1,
  1, 0, 0, 0, 1, 0, 1, 1, 1, 0, 0, 0, 1,
  1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1,
  0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0,
  1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1,
  0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 0,
  1, 1, 1, 1, 1, 0, 0, 1, 1, 0, 1, 1, 1,
  1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1,
  1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1,
  1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 1, 0,
  1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1,
];

export default function QrPage() {
  return (
    <>
      <PageHeader title="Sign in from laptop" />
      <main className="px-5 pt-10 pb-8 flex flex-col items-center text-left">
        <div
          aria-label="QR sign-in placeholder"
          className="grid grid-cols-13 gap-0.5 rounded-2xl border border-neutral-200 bg-white p-4"
          style={{ gridTemplateColumns: 'repeat(13, minmax(0, 1fr))' }}
        >
          {QR_PATTERN.map((cell, idx) => (
            <div
              key={idx}
              className={`h-3.5 w-3.5 ${cell === 1 ? 'bg-black' : 'bg-white'}`}
            />
          ))}
        </div>

        <p className="mt-8 w-full text-[15px] leading-relaxed text-neutral-500">
          Open PINGME on your phone, tap Scan, and point the camera at this code.
          It expires in 2 minutes and works once.
        </p>
      </main>
    </>
  );
}
