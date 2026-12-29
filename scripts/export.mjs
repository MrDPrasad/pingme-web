/**
 * Node-only CSV export script for any Firestore collection.
 * Usage: node scripts/export.mjs bookings
 */
import { writeFileSync } from 'node:fs';
import admin from 'firebase-admin';

const col = process.argv[2] || 'bookings';
const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'pingme-dev';
if (!admin.apps.length) {
  admin.initializeApp({ projectId });
}
const db = admin.firestore();

async function run() {
  const snap = await db.collection(col).limit(1000).get();
  const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  if (rows.length === 0) {
    console.log(`No documents in ${col}.`);
    return;
  }
  const headers = Array.from(rows.reduce((s, r) => { Object.keys(r).forEach((k) => s.add(k)); return s; }, new Set()));
  const esc = (v) => `"${(v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)).replace(/"/g, '""')}"`;
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\n');
  const file = `${col}-${new Date().toISOString().slice(0, 10)}.csv`;
  writeFileSync(file, csv, 'utf8');
  console.log(`Exported ${rows.length} rows to ${file}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
