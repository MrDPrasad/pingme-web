/**
 * Node-only Firestore backup script. Exports core collections to JSON file.
 * Usage: node scripts/backup.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import admin from 'firebase-admin';

const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'pingme-dev';
if (!admin.apps.length) {
  admin.initializeApp({ projectId });
}
const db = admin.firestore();

const COLLECTIONS = [
  'config',
  'categories',
  'services',
  'serviceVersions',
  'priceRules',
  'commissionRules',
  'zones',
  'coupons',
  'content',
  'bookings',
  'refunds',
  'tickets',
  'stats_daily',
  'auditLog',
];

async function run() {
  const dump = { projectId, exportedAt: new Date().toISOString(), collections: {} };
  for (const col of COLLECTIONS) {
    const snap = await db.collection(col).get();
    dump.collections[col] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }
  const outDir = resolve(process.cwd(), 'backups');
  mkdirSync(outDir, { recursive: true });
  const file = resolve(outDir, `firestore-backup-${new Date().toISOString().slice(0, 10)}.json`);
  writeFileSync(file, JSON.stringify(dump, null, 2), 'utf8');
  console.log(`Backup written to ${file}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
