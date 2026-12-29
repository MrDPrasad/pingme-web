'use client';

import { useEffect, useState } from 'react';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { CustomerDoc } from '@pingme/shared';
import { getFirebase } from '@/lib/firebase';
import { callFn } from '@/lib/repo';
import { exportToCsv } from '@/lib/csv';
import { Badge, Card, btnSecondary, fieldInput } from '@/components/ui';

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<CustomerDoc[]>([]);
  const [search, setSearch] = useState('');
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState('');

  async function load() {
    const { db } = getFirebase();
    if (!db) return;
    const snap = await getDocs(query(collection(db, 'customers'), limit(50)));
    setCustomers(snap.docs.map((d) => d.data() as CustomerDoc));
  }

  useEffect(() => { load(); }, []);

  const filtered = search.trim()
    ? customers.filter((c) =>
        `${c.name} ${c.phoneMasked} ${c.uid}`.toLowerCase().includes(search.trim().toLowerCase())
      )
    : customers;

  async function toggleBlock(customer: CustomerDoc) {
    if (!reason.trim()) {
      setMsg('Enter a reason before blocking or unblocking a customer.');
      return;
    }
    try {
      await callFn('adminBlockCustomer', {
        customerId: customer.uid,
        blocked: !customer.blocked,
        reason: reason.trim(),
      });
      setMsg(`${customer.blocked ? 'Unblocked' : 'Blocked'} ${customer.name}.`);
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Action failed.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-black">Customers</h1>
        <button
          type="button"
          onClick={() => exportToCsv('customers.csv', filtered as unknown as Array<Record<string, unknown>>)}
          className={`${btnSecondary} !w-auto px-4`}
        >
          Export CSV
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input
          type="search"
          placeholder="Search by masked phone or name…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={fieldInput}
        />
        <input
          type="text"
          placeholder="Reason for block / unblock"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className={fieldInput}
        />
      </div>

      {msg && <p className="text-sm text-black">{msg}</p>}

      <div className="space-y-3">
        {filtered.length === 0 ? (
          <Card><p className="text-sm text-neutral-500">No customers found.</p></Card>
        ) : (
          filtered.map((c) => (
            <Card key={c.uid} className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-black">{c.name}</p>
                <p className="text-xs text-neutral-500">
                  {c.phoneMasked} · Offers consent: {c.consent?.offers ? 'Yes' : 'No'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge solid={!c.blocked}>{c.blocked ? 'Blocked' : 'Active'}</Badge>
                <button
                  type="button"
                  onClick={() => toggleBlock(c)}
                  className="text-xs font-medium underline underline-offset-4"
                >
                  {c.blocked ? 'Unblock' : 'Block'}
                </button>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
