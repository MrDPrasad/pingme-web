'use client';

import { useEffect, useRef, useState } from 'react';
import { BellRing } from 'lucide-react';
import { btnPrimary, btnSecondary } from './ui';

export interface IncomingOfferPayload {
  offerId: string;
  bookingId: string;
  serviceName: string;
  date: string;
  slot: string;
  area: string;
  distanceKm?: string;
  payoutDisplay?: string;
  expiresAt: string;
  ringDurationSeconds?: number;
}

export function IncomingJobOverlay({
  offer,
  onRespond,
}: {
  offer: IncomingOfferPayload;
  onRespond: (offerId: string, decision: 'accept' | 'decline') => Promise<void>;
}) {
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.max(0, Math.floor((new Date(offer.expiresAt).getTime() - Date.now()) / 1000))
  );
  const [busy, setBusy] = useState(false);
  const audioRef = useRef<number | null>(null);

  useEffect(() => {
    const ringMaxMs = (offer.ringDurationSeconds ?? 30) * 1000;
    const startedAt = Date.now();

    const triggerRing = () => {
      if (Date.now() - startedAt > ringMaxMs) return;
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate([400, 200, 400]);
        } catch {
          // Ignore vibration restrictions
        }
      }
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(660, ctx.currentTime);
          osc.frequency.setValueAtTime(880, ctx.currentTime + 0.15);
          gain.gain.setValueAtTime(0.08, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.45);
        }
      } catch {
        // Ignore audio blocks before user gesture
      }
    };

    triggerRing();
    audioRef.current = window.setInterval(triggerRing, 2500);

    const countdown = window.setInterval(() => {
      const left = Math.max(0, Math.floor((new Date(offer.expiresAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(left);
    }, 1000);

    return () => {
      if (audioRef.current) window.clearInterval(audioRef.current);
      window.clearInterval(countdown);
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(0);
        } catch {
          // Ignore
        }
      }
    };
  }, [offer.expiresAt, offer.ringDurationSeconds]);

  async function respond(decision: 'accept' | 'decline') {
    setBusy(true);
    try {
      await onRespond(offer.offerId, decision);
    } finally {
      setBusy(false);
    }
  }

  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Incoming job request"
      className="fixed inset-0 z-50 flex flex-col justify-between bg-black p-6 text-white min-h-[100dvh]"
    >
      <div className="pt-[env(safe-area-inset-top)] space-y-4">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/30 px-3 py-1.5 text-xs font-medium">
          <BellRing className="h-4 w-4" strokeWidth={1.8} />
          <span>Incoming job · {mins}:{secs}</span>
        </div>

        <h2 className="text-3xl font-semibold tracking-tight">{offer.serviceName}</h2>
        <p className="text-base text-neutral-300">
          {offer.date} · {offer.slot}
        </p>

        <div className="mt-6 space-y-2 rounded-2xl border border-white/20 p-4 text-sm">
          <div className="flex justify-between">
            <span className="text-neutral-400">Area</span>
            <span className="font-medium">{offer.area}</span>
          </div>
          {offer.distanceKm && (
            <div className="flex justify-between">
              <span className="text-neutral-400">Distance</span>
              <span className="font-medium">{offer.distanceKm} km</span>
            </div>
          )}
          {offer.payoutDisplay && (
            <div className="flex justify-between">
              <span className="text-neutral-400">Your payout</span>
              <span className="font-semibold text-white">{offer.payoutDisplay}</span>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-3 pb-[env(safe-area-inset-bottom)]">
        <button
          type="button"
          disabled={busy || secondsLeft === 0}
          onClick={() => respond('accept')}
          className={`${btnPrimary} !bg-white !text-black`}
        >
          {busy ? 'Confirming…' : 'Accept job'}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => respond('decline')}
          className={`${btnSecondary} !bg-black !text-white !border-white/30`}
        >
          Decline
        </button>
      </div>
    </div>
  );
}
