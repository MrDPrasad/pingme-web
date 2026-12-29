'use client';

import { useEffect, useState } from 'react';
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { TicketDoc } from '@pingme/shared';
import { getFirebase } from '@/lib/firebase';
import { callFn } from '@/lib/repo';
import { Badge, Card, btnPrimary, fieldInput } from '@/components/ui';

export default function AdminSupportPage() {
  const [tickets, setTickets] = useState<TicketDoc[]>([]);
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');

  async function load() {
    const { db } = getFirebase();
    if (!db) return;
    const snap = await getDocs(query(collection(db, 'tickets'), orderBy('slaDueAt', 'asc'), limit(20)));
    setTickets(snap.docs.map((d) => d.data() as TicketDoc));
  }

  useEffect(() => { load(); }, []);

  async function sendReply(ticketId: string) {
    const text = (replyText[ticketId] ?? '').trim();
    if (!text) return;
    try {
      await callFn('replyTicket', { ticketId, text });
      setReplyText((prev) => ({ ...prev, [ticketId]: '' }));
      setMsg(`Reply sent on ticket ${ticketId}.`);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Reply failed.');
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-black">Support inbox</h1>
      {msg && <p className="text-sm text-black">{msg}</p>}
      <div className="space-y-3">
        {tickets.length === 0 ? (
          <Card><p className="text-sm text-neutral-500">No open tickets.</p></Card>
        ) : (
          tickets.map((t) => (
            <Card key={t.id} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-black">{t.subject}</p>
                  <p className="text-xs text-neutral-500">
                    {t.id} · {t.bookingId ? `Booking ${t.bookingId} · ` : ''}SLA due {t.slaDueAt.slice(0, 10)}
                  </p>
                </div>
                <Badge solid={t.status === 'resolved'}>{t.status.replace('_', ' ')}</Badge>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Write reply…"
                  value={replyText[t.id] ?? ''}
                  onChange={(e) => setReplyText((prev) => ({ ...prev, [t.id]: e.target.value }))}
                  className={fieldInput}
                />
                <button type="button" onClick={() => sendReply(t.id)} className={`${btnPrimary} !w-auto px-4`}>Reply</button>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
