'use client';

import { useEffect, useState } from 'react';
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { AuditLogDoc } from '@pingme/shared';
import { getFirebase } from '@/lib/firebase';
import { exportToCsv } from '@/lib/csv';
import { Card, btnSecondary, fieldInput } from '@/components/ui';

export default function AdminAuditPage() {
  const [entries, setEntries] = useState<AuditLogDoc[]>([]);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    const { db } = getFirebase();
    if (!db) return;
    getDocs(query(collection(db, 'auditLog'), orderBy('at', 'desc'), limit(50)))
      .then((snap) => setEntries(snap.docs.map((d) => d.data() as AuditLogDoc)))
      .catch(() => setEntries([]));
  }, []);

  const filtered = filter.trim()
    ? entries.filter((e) =>
        `${e.action} ${e.entity} ${e.entityId} ${e.actor}`.toLowerCase().includes(filter.toLowerCase())
      )
    : entries;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-black">Audit log</h1>
          <p className="text-xs text-neutral-500">Append-only record of every admin write.</p>
        </div>
        <button type="button" onClick={() => exportToCsv('audit-log.csv', filtered as unknown as Array<Record<string, unknown>>)} className={`${btnSecondary} !w-auto px-4`}>
          Export CSV
        </button>
      </div>

      <input
        type="search"
        placeholder="Filter by actor, action, or entity…"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        className={fieldInput}
      />

      <div className="space-y-2">
        {filtered.map((e) => (
          <Card key={e.id}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <p className="font-semibold text-black">{e.action}</p>
              <span className="text-xs text-neutral-500">{e.at.slice(0, 19).replace('T', ' ')}</span>
            </div>
            <p className="mt-1 text-xs text-neutral-600">
              {e.entity}/{e.entityId} · actor: {e.actor} ({e.actorRole}) · ip: {e.ip ?? 'internal'}
            </p>
          </Card>
        ))}
      </div>
    </div>
  );
}
