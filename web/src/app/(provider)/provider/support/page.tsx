'use client';

import { useState } from 'react';
import { callFn } from '@/lib/repo';
import { btnPrimary, fieldInput, fieldLabel } from '@/components/ui';

export default function ProviderSupportPage() {
  const [bookingId, setBookingId] = useState('');
  const [type, setType] = useState('Problem customer');
  const [description, setDescription] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    try {
      await callFn('createTicket', {
        bookingId: bookingId.trim() || undefined,
        type,
        subject: type,
        description: description.trim(),
      });
      setDescription('');
      setMsg('Support ticket submitted.');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to submit ticket.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="px-4 sm:px-6 pt-6 pb-8 max-w-xl space-y-5">
      <h1 className="text-2xl font-semibold text-black">Provider help & safety</h1>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="ps-type" className={fieldLabel}>Issue type</label>
          <select id="ps-type" value={type} onChange={(e) => setType(e.target.value)} className={fieldInput}>
            <option value="Problem customer">Report a problem customer</option>
            <option value="Payout query">Payout or statement query</option>
            <option value="App or ring issue">App or incoming ring issue</option>
            <option value="Other">Other</option>
          </select>
        </div>
        <div>
          <label htmlFor="ps-booking" className={fieldLabel}>Booking ID (optional)</label>
          <input id="ps-booking" type="text" value={bookingId} onChange={(e) => setBookingId(e.target.value)} className={fieldInput} />
        </div>
        <div>
          <label htmlFor="ps-desc" className={fieldLabel}>Details</label>
          <textarea
            id="ps-desc"
            rows={4}
            required
            minLength={10}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={`${fieldInput} min-h-[110px] resize-none`}
          />
        </div>
        {msg && <p className="text-sm text-black">{msg}</p>}
        <button type="submit" disabled={busy} className={btnPrimary}>
          {busy ? 'Submitting…' : 'Submit report'}
        </button>
      </form>
    </main>
  );
}
