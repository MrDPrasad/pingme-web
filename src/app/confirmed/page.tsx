'use client';

import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { Booking } from '@/lib/data';
import { getLastBooking } from '@/lib/store';
import { ButtonLink, Card, Row } from '@/components/ui';

export default function ConfirmedPage() {
  const [loaded, setLoaded] = useState(false);
  const [booking, setBooking] = useState<Booking | null>(null);

  useEffect(() => {
    const last = getLastBooking();
    setBooking(last);
    setLoaded(true);

    if (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined'
    ) {
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(
          'Booking received. We are matching a verified provider now.'
        );
        utterance.lang = 'en-IN';
        window.speechSynthesis.speak(utterance);
      } catch {
        // Ignore speech synthesis errors
      }
    }
  }, []);

  if (!loaded) {
    return <main className="px-5 pt-16" />;
  }

  return (
    <main className="flex min-h-[calc(100vh-6rem)] flex-col items-center justify-center px-5 py-10">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-black text-white">
        <Check className="h-7 w-7" strokeWidth={2} />
      </div>

      <h1 className="mt-5 text-2xl font-semibold tracking-tight text-black">
        Booking received
      </h1>
      <p className="mt-2 text-center text-[15px] leading-relaxed text-neutral-500">
        We are matching a verified provider now. You will be notified as soon as
        one accepts.
      </p>

      {booking && (
        <Card className="mt-6 w-full divide-y divide-neutral-100">
          <Row label="Booking ID" value={booking.id} />
          <Row label="Service" value={booking.serviceName} />
          <Row label="Date" value={booking.date} />
          <Row label="Time" value={booking.slot} />
        </Card>
      )}

      <div className="mt-8 w-full space-y-3">
        <ButtonLink href="/bookings" variant="primary">
          Track booking
        </ButtonLink>
        <ButtonLink href="/" variant="secondary">
          Back to home
        </ButtonLink>
      </div>
    </main>
  );
}
