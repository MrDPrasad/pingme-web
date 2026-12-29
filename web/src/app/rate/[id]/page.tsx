'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Star } from 'lucide-react';
import { callFn } from '@/lib/repo';
import { PageHeader } from '@/components/PageHeader';
import { btnPrimary, fieldInput, fieldLabel } from '@/components/ui';

export default function RatePage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (stars < 1) return;
    setBusy(true);
    setError('');
    try {
      await callFn('submitRating', {
        bookingId: params.id,
        stars,
        comment: comment.trim() || undefined,
      });
      router.push(`/bookings/${params.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save rating.');
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Rate your service" />
      <main className="px-4 sm:px-6 pt-6 pb-8 max-w-md mx-auto">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <span className={fieldLabel}>Rating</span>
            <div className="flex items-center gap-2 pt-1">
              {[1, 2, 3, 4, 5].map((value) => {
                const active = value <= stars;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-label={`${value} star${value > 1 ? 's' : ''}`}
                    onClick={() => setStars(value)}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
                  >
                    <Star
                      className={`h-9 w-9 ${active ? 'fill-black text-black' : 'text-neutral-300'}`}
                      strokeWidth={1.6}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="rate-comment" className={fieldLabel}>Comments (optional)</label>
            <textarea
              id="rate-comment"
              rows={4}
              placeholder="Share how the visit went"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className={`${fieldInput} min-h-[110px] resize-none`}
            />
          </div>

          {error && <p className="text-[13px] text-black">{error}</p>}

          <button type="submit" disabled={stars < 1 || busy} className={btnPrimary}>
            {busy ? 'Saving…' : 'Submit rating'}
          </button>
        </form>
      </main>
    </>
  );
}
