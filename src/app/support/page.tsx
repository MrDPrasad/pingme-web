'use client';

import { useEffect, useState } from 'react';
import { Booking } from '@/lib/data';
import { SupportTicket, addTicket, getBookings, getTickets } from '@/lib/store';
import {
  Badge,
  Card,
  SectionTitle,
  btnPrimary,
  fieldInput,
  fieldLabel,
} from '@/components/ui';

const ISSUE_TYPES = [
  'Service issue',
  'Late arrival',
  'Payment or refund',
  'Provider behaviour',
  'Other',
];

export default function SupportPage() {
  const [loaded, setLoaded] = useState(false);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [bookingId, setBookingId] = useState('');
  const [issueType, setIssueType] = useState(ISSUE_TYPES[0]);
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [submittedMsg, setSubmittedMsg] = useState('');

  useEffect(() => {
    const b = getBookings();
    setBookings(b);
    if (b.length > 0) {
      setBookingId(b[0].id);
    }
    setTickets(getTickets());
    setLoaded(true);
  }, []);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (description.trim().length < 10) {
      setError('Please describe the issue in at least 10 characters.');
      setSubmittedMsg('');
      return;
    }
    setError('');

    // TODO(backend): Submit support ticket to backend helpdesk service.
    const ticket: SupportTicket = {
      id: `T${Math.floor(1000 + Math.random() * 9000)}`,
      bookingId: bookingId || 'General',
      issueType,
      description: description.trim(),
      createdAt: new Date().toISOString(),
    };
    addTicket(ticket);
    setTickets(getTickets());
    setDescription('');
    setSubmittedMsg('Support request received. We will reply within 24 hours.');
  }

  return (
    <main className="px-5 pt-8 pb-6">
      <h1 className="text-2xl font-semibold tracking-tight text-black">Help</h1>
      <p className="mt-1.5 text-[13px] text-neutral-500">
        Support hours: to be confirmed. We reply within 24 hours.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
        <div>
          <label htmlFor="support-booking" className={fieldLabel}>
            Booking
          </label>
          <select
            id="support-booking"
            value={bookingId}
            onChange={(e) => setBookingId(e.target.value)}
            className={fieldInput}
          >
            {bookings.length === 0 ? (
              <option value="General">General enquiry</option>
            ) : (
              bookings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.id} · {b.serviceName}
                </option>
              ))
            )}
          </select>
        </div>

        <div>
          <label htmlFor="support-issue" className={fieldLabel}>
            Issue type
          </label>
          <select
            id="support-issue"
            value={issueType}
            onChange={(e) => setIssueType(e.target.value)}
            className={fieldInput}
          >
            {ISSUE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="support-description" className={fieldLabel}>
            Description
          </label>
          <textarea
            id="support-description"
            rows={4}
            placeholder="Tell us what happened"
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (error) setError('');
            }}
            className={`${fieldInput} min-h-[110px] resize-none`}
          />
        </div>

        {error && <p className="text-[13px] text-black">{error}</p>}
        {submittedMsg && (
          <p className="text-[13px] text-black">{submittedMsg}</p>
        )}

        <button type="submit" className={btnPrimary}>
          Submit ticket
        </button>
      </form>

      {loaded && tickets.length > 0 && (
        <>
          <SectionTitle>My tickets</SectionTitle>
          <div className="space-y-3">
            {tickets.map((t) => (
              <Card key={t.id}>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[15px] font-medium text-black">
                      {t.issueType}
                    </p>
                    <p className="mt-0.5 text-[13px] text-neutral-500">
                      Booking {t.bookingId}
                    </p>
                  </div>
                  <Badge>Open</Badge>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </main>
  );
}
