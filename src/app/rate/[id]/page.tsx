'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Star } from 'lucide-react';
import { PageHeader } from '@/components/PageHeader';
import { btnPrimary, fieldInput, fieldLabel } from '@/components/ui';

export default function RatePage() {
  const router = useRouter();
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (stars < 1) return;
    // TODO(backend): Persist customer rating and review for the booking.
    router.back();
  }

  return (
    <>
      <PageHeader title="Rate your service" />
      <main className="px-5 pt-6 pb-8">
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
                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl transition duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
                  >
                    <Star
                      className={`h-9 w-9 ${
                        active
                          ? 'fill-black text-black'
                          : 'text-neutral-300'
                      }`}
                      strokeWidth={1.6}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="rate-comment" className={fieldLabel}>
              Comments (optional)
            </label>
            <textarea
              id="rate-comment"
              rows={4}
              placeholder="Share how the visit went"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className={`${fieldInput} min-h-[110px] resize-none`}
            />
          </div>

          <button
            type="submit"
            disabled={stars < 1}
            className={btnPrimary}
          >
            Submit rating
          </button>
        </form>
      </main>
    </>
  );
}
