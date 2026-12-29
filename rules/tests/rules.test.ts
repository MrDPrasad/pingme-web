import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';

const EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST;

const describeEmulator = EMULATOR_HOST ? describe : describe.skip;

let testEnv: RulesTestEnvironment;

describeEmulator('Firestore Security Rules', () => {
  beforeAll(async () => {
    const [host, portStr] = (EMULATOR_HOST ?? '127.0.0.1:8080').split(':');
    testEnv = await initializeTestEnvironment({
      projectId: 'pingme-rules-test',
      firestore: {
        rules: readFileSync(resolve(__dirname, '../firestore.rules'), 'utf8'),
        host,
        port: Number(portStr),
      },
    });
  });

  afterAll(async () => {
    if (testEnv) await testEnv.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'categories/fix'), { name: 'Fix-it', active: true });
      await setDoc(doc(db, 'services/plumb'), { name: 'Plumbing', published: true });
      await setDoc(doc(db, 'commissionRules/cr1'), { ruleType: 'flat_booking', status: 'published' });
      await setDoc(doc(db, 'bookings/b1'), {
        customerId: 'cust-1',
        providerId: 'prov-1',
        status: 'en_route',
      });
      await setDoc(doc(db, 'locations/prov-1'), {
        providerId: 'prov-1',
        bookingId: 'b1',
        lat: 12.76,
        lng: 75.2,
      });
      await setDoc(doc(db, 'auditLog/a1'), { action: 'test', actor: 'admin-1' });
      await setDoc(doc(db, 'customers/cust-1/addresses/addr-1'), { label: 'Home' });
      await setDoc(doc(db, 'notifications/cust-1/items/n1'), { title: 'Hi', read: false });
    });
  });

  it('allows public read of categories and services, denies direct writes', async () => {
    const anon = testEnv.unauthenticatedContext().firestore();
    await assertSucceeds(getDoc(doc(anon, 'categories/fix')));
    await assertSucceeds(getDoc(doc(anon, 'services/plumb')));
    await assertFails(setDoc(doc(anon, 'services/plumb'), { name: 'Hacked' }));
  });

  it('restricts commissionRules strictly to finance/super_admin with TOTP MFA', async () => {
    const cust = testEnv.authenticatedContext('cust-1', { role: 'customer' }).firestore();
    const ops = testEnv.authenticatedContext('ops-1', {
      role: 'ops',
      firebase: { sign_in_second_factor: 'totp' },
    }).firestore();
    const financeNoMfa = testEnv.authenticatedContext('fin-1', { role: 'finance' }).firestore();
    const financeMfa = testEnv.authenticatedContext('fin-2', {
      role: 'finance',
      firebase: { sign_in_second_factor: 'totp' },
    }).firestore();

    await assertFails(getDoc(doc(cust, 'commissionRules/cr1')));
    await assertFails(getDoc(doc(ops, 'commissionRules/cr1')));
    await assertFails(getDoc(doc(financeNoMfa, 'commissionRules/cr1')));
    await assertSucceeds(getDoc(doc(financeMfa, 'commissionRules/cr1')));
    await assertFails(setDoc(doc(financeMfa, 'commissionRules/cr1'), { ruleType: 'free' }));
  });

  it('allows booking owner & assigned provider to read booking, denies strangers', async () => {
    const owner = testEnv.authenticatedContext('cust-1', { role: 'customer' }).firestore();
    const prov = testEnv.authenticatedContext('prov-1', { role: 'provider' }).firestore();
    const other = testEnv.authenticatedContext('cust-2', { role: 'customer' }).firestore();

    await assertSucceeds(getDoc(doc(owner, 'bookings/b1')));
    await assertSucceeds(getDoc(doc(prov, 'bookings/b1')));
    await assertFails(getDoc(doc(other, 'bookings/b1')));
    await assertFails(updateDoc(doc(owner, 'bookings/b1'), { status: 'completed' }));
  });

  it('allows live location read only by assigned customer while en_route/in_progress', async () => {
    const owner = testEnv.authenticatedContext('cust-1', { role: 'customer' }).firestore();
    const other = testEnv.authenticatedContext('cust-2', { role: 'customer' }).firestore();
    await assertSucceeds(getDoc(doc(owner, 'locations/prov-1')));
    await assertFails(getDoc(doc(other, 'locations/prov-1')));
  });

  it('makes auditLog append-only and never deletable by clients', async () => {
    const superAdmin = testEnv.authenticatedContext('sa-1', {
      role: 'super_admin',
      firebase: { sign_in_second_factor: 'totp' },
    }).firestore();
    await assertSucceeds(getDoc(doc(superAdmin, 'auditLog/a1')));
    await assertFails(deleteDoc(doc(superAdmin, 'auditLog/a1')));
    await assertFails(setDoc(doc(superAdmin, 'auditLog/a2'), { action: 'fake' }));
  });

  it('allows notification owner to only mark read', async () => {
    const owner = testEnv.authenticatedContext('cust-1', { role: 'customer' }).firestore();
    await assertSucceeds(updateDoc(doc(owner, 'notifications/cust-1/items/n1'), { read: true }));
    await assertFails(updateDoc(doc(owner, 'notifications/cust-1/items/n1'), { title: 'Tampered' }));
  });

  it('enforces provider access rules for profile, documents, and offers', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'providers/prov-1'), { uid: 'prov-1', status: 'approved' });
      await setDoc(doc(db, 'providers/prov-1/documents/d1'), { type: 'id_proof', status: 'pending' });
      await setDoc(doc(db, 'offers/o1'), { bookingId: 'b1', providerId: 'prov-1', result: 'pending' });
    });

    const prov1 = testEnv.authenticatedContext('prov-1', { role: 'provider' }).firestore();
    const prov2 = testEnv.authenticatedContext('prov-2', { role: 'provider' }).firestore();

    await assertSucceeds(getDoc(doc(prov1, 'providers/prov-1')));
    await assertFails(getDoc(doc(prov2, 'providers/prov-1')));
    await assertFails(updateDoc(doc(prov1, 'providers/prov-1'), { status: 'approved' }));
    await assertFails(getDoc(doc(prov1, 'providers/prov-1/documents/d1')));
    await assertSucceeds(getDoc(doc(prov1, 'offers/o1')));
    await assertFails(getDoc(doc(prov2, 'offers/o1')));
  });
});
