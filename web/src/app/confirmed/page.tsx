'use client';

import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { BookingDoc } from '@pingme/shared';
import { fetchBookingById } from '@/lib/repo';
import { ButtonLink, Card, Row } from '@/components/ui';

function playConfirmationChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(783.99, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Ignore audio context blocks
  }
}

export default function ConfirmedPage() {
  const [loaded, setLoaded] = useState(false);
  const [booking, setBooking] = useState<BookingDoc | null>(null);

  useEffect(() => {
    const id = typeof window !== 'undefined' ? sessionStorage.getItem('pingme.lastBookingId') : null;
    if (id) {
      fetchBookingById(id).then((b) => {
        setBooking(b);
        setLoaded(true);
      });
    } else {
      setLoaded(true);
    }

    // Preserve Part 1 spoken confirmation and chime
    playConfirmationChime();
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

  if (!loaded) return <main className="px-4 sm:px-6 pt-16" />;

  return (
    <main className="flex min-h-[calc(100dvh-6rem)] flex-col items-center justify-center px-4 sm:px-6 py-10 max-w-md mx-auto">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-black text-white">
        <Check className="h-7 w-7" strokeWidth={2} />
      </div>

      <h1 className="mt-5 text-2xl font-semibold tracking-tight text-black">
        Booking received
      </h1>
      <p className="mt-2 text-center text-[15px] leading-relaxed text-neutral-500">
        We are matching a verified provider now. You will be notified as soon as one accepts.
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
        <ButtonLink href={booking ? `/bookings/${booking.id}` : '/bookings'} variant="primary">
          Track booking
        </ButtonLink>
        <ButtonLink href="/" variant="secondary">
          Back to home
        </ButtonLink>
      </div>
    </main>
  );
}
