'use client';

import { useEffect, useState } from 'react';
import { BookingDoc, TicketDoc } from '@pingme/shared';
import { useAuth } from '@/lib/authContext';
import { callFn, fetchAppConfig, fetchCustomerBookings, fetchCustomerTickets } from '@/lib/repo';
import { Badge, Card, SectionTitle, btnPrimary, fieldInput, fieldLabel } from '@/components/ui';

const ISSUE_TYPES = [
  'Service issue',
  'Late arrival',
  'Payment or refund',
  'Provider behaviour',
  'Other',
];

export default function SupportPage() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<BookingDoc[]>([]);
  const [tickets, setTickets] = useState<TicketDoc[]>([]);
  const [supportHours, setSupportHours] = useState('Support hours configured in admin');
  const [bookingId, setBookingId] = useState('');
  const [issueType, setIssueType] = useState(ISSUE_TYPES[0]);
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [submittedMsg, setSubmittedMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchAppConfig().then((cfg) => {
      if (cfg?.supportHours?.label) setSupportHours(cfg.supportHours.label);
    });
    if (!user) return;
    Promise.all([fetchCustomerBookings(user.uid), fetchCustomerTickets(user.uid)]).then(([b, t]) => {
      setBookings(b);
      if (b[0]) setBookingId(b[0].id);
      setTickets(t);
    });
  }, [user]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      setError('Please sign in to create a support ticket.');
      return;
    }
    if (description.trim().length < 10) {
      setError('Please describe the issue in at least 10 characters.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      await callFn('createTicket', {
        bookingId: bookingId || undefined,
        type: issueType,
        subject: issueType,
        description: description.trim(),
      });
      setDescription('');
      setSubmittedMsg('Support ticket received. Our team will respond within the SLA shown.');
      setTickets(await fetchCustomerTickets(user.uid));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create ticket.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="px-4 sm:px-6 pt-8 pb-6 max-w-2xl">
      <h1 className="text-2xl font-semibold tracking-tight text-black">Help</h1>
      <p className="mt-1.5 text-[13px] text-neutral-500">{supportHours}</p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
        <div>
          <label htmlFor="support-booking" className={fieldLabel}>Booking</label>
          <select id="support-booking" value={bookingId} onChange={(e) => setBookingId(e.target.value)} className={fieldInput}>
            <option value="">General enquiry</option>
            {bookings.map((b) => (
              <option key={b.id} value={b.id}>{b.id} · {b.serviceName}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="support-issue" className={fieldLabel}>Issue type</label>
          <select id="support-issue" value={issueType} onChange={(e) => setIssueType(e.target.value)} className={fieldInput}>
            {ISSUE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>

        <div>
          <label htmlFor="support-description" className={fieldLabel}>Description</label>
          <textarea
            id="support-description"
            rows={4}
            placeholder="Tell us what happened"
            value={description}
            onChange={(e) => { setDescription(e.target.value); setError(''); }}
            className={`${fieldInput} min-h-[110px] resize-none`}
          />
        </div>

        {error && <p className="text-[13px] text-black">{error}</p>}
        {submittedMsg && <p className="text-[13px] text-black">{submittedMsg}</p>}

        <button type="submit" disabled={busy} className={btnPrimary}>
          {busy ? 'Submitting…' : 'Submit ticket'}
        </button>
      </form>

      {tickets.length > 0 && (
        <>
          <SectionTitle>My tickets</SectionTitle>
          <div className="space-y-3">
            {tickets.map((t) => (
              <Card key={t.id}>
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[15px] font-medium text-black truncate">{t.subject}</p>
                    <p className="mt-0.5 text-[13px] text-neutral-500">
                      {t.bookingId ? `Booking ${t.bookingId} · ` : ''}SLA due {t.slaDueAt.slice(0, 10)}
                    </p>
                  </div>
                  <Badge solid={t.status === 'resolved'}>{t.status.replace('_', ' ')}</Badge>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </main>
  );
}
