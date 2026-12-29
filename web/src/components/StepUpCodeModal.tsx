'use client';

import { useState } from 'react';
import { btnPrimary, btnSecondary, fieldInput, fieldLabel } from './ui';

/**
 * Step-up in-app confirmation code (preserved from Part 1).
 * NEVER used as a substitute for SMS OTP on first sign-in — strictly for
 * confirming sensitive actions inside an already signed-in session.
 */
export function StepUpCodeModal({
  title,
  actionLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  actionLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const [code] = useState(() => String(Math.floor(1000 + Math.random() * 9000)));
  const [entered, setEntered] = useState('');
  const [error, setError] = useState('');

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (entered.trim() !== code) {
      setError('Code does not match. Please enter the 4-digit confirmation code.');
      return;
    }
    onConfirm();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-2xl bg-white p-6 space-y-4 border border-neutral-200"
      >
        <h2 className="text-lg font-semibold text-black">{title}</h2>
        <p className="text-[13px] text-neutral-500">
          Step-up confirmation code (already signed-in session only):
        </p>
        <p className="font-mono text-2xl font-semibold tracking-widest text-black">{code}</p>
        <div>
          <label htmlFor="stepup-code" className={fieldLabel}>
            Enter 4-digit code
          </label>
          <input
            id="stepup-code"
            type="text"
            inputMode="numeric"
            maxLength={4}
            value={entered}
            onChange={(e) => {
              setEntered(e.target.value.replace(/\D/g, '').slice(0, 4));
              setError('');
            }}
            className={`${fieldInput} font-mono text-center tracking-widest`}
          />
        </div>
        {error && <p className="text-[13px] text-black">{error}</p>}
        <div className="flex gap-2 pt-1">
          <button type="button" onClick={onCancel} className={btnSecondary}>
            Cancel
          </button>
          <button type="submit" disabled={entered.length !== 4} className={btnPrimary}>
            {actionLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
