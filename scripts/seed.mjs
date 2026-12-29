/**
 * Node-only Firestore seed script for dev/staging.
 * Populates config/app, categories, services, zones, coupons, commissionRules, and content.
 *
 * Usage (with emulator):
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node scripts/seed.mjs
 */
import admin from 'firebase-admin';

const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'pingme-dev';
if (!admin.apps.length) {
  admin.initializeApp({ projectId });
}
const db = admin.firestore();
const nowIso = new Date().toISOString();

const APP_CONFIG = {
  version: 1,
  cityLabel: 'Puttur',
  businessHours: { start: '08:00', end: '21:00' },
  supportHours: { start: '09:00', end: '20:00', label: 'Daily, 9 AM – 8 PM IST' },
  slots: ['9 AM – 12 PM', '12 PM – 4 PM', '4 PM – 8 PM'],
  bookingLeadMinutes: 60,
  maxNotesLength: 300,
  freeReschedules: 1,
  defaultZoneRadiusM: 8000,
  otp: {
    length: 6,
    expirySeconds: 300,
    maxRequestsPerPhonePerHour: 3,
    maxRequestsPerIpPerHour: 10,
    maxFailedAttempts: 5,
    lockMinutes: 30,
    fast2smsDltTemplateId: process.env.FAST2SMS_DLT_TEMPLATE_ID || '',
  },
  qr: { expirySeconds: 120 },
  chat: { maxMessagesPerWindow: 20, windowMinutes: 5, retentionDays: 180 },
  cancellation: {
    windows: [
      { minHoursBefore: 6, refundPercent: 100, label: 'Free cancellation (6+ hours before slot)' },
      { minHoursBefore: 2, refundPercent: 50, label: '50% refund (2–6 hours before slot)' },
      { minHoursBefore: 0, refundPercent: 0, label: 'No refund under 2 hours before slot' },
    ],
    allowCouponRefundOption: true,
    standardRefundWorkingDays: 7,
  },
  rating: { editWindowHours: 24 },
  matching: {
    offerTimeoutSeconds: 300,
    unfilledSlaMinutes: 15,
    unpaidExpiryMinutes: 20,
    ringDurationSeconds: 30,
    maxSearchRadiusM: 12000,
    locationThrottleSeconds: 30,
    locationMinMoveM: 50,
  },
  support: { defaultSlaHours: 24, escalationHours: 12 },
  refunds: { dualApprovalThresholdPaise: 100000, supportMaxRefundPaise: 50000 },
  retention: { locationDays: 30, chatDays: 180, kycDaysAfterOffboard: 365 },
  session: { adminIdleTimeoutMinutes: 480 },
  alerts: {
    mapsMonthlyQuotaThreshold: 10000,
    smsMonthlyQuotaThreshold: 5000,
    blazeBudgetAlertInr: [500, 1500],
  },
  featureFlags: {
    bookingEnabled: true,
    paymentsEnabled: true,
    providerOnboardingEnabled: true,
    mapsEnabled: true,
    maintenanceMode: false,
    routePayoutsEnabled: false,
    videoDeliverablesEnabled: false,
  },
  updatedAt: nowIso,
  updatedBy: 'seed',
};

const CATEGORIES = [
  { id: 'fix', name: 'Fix-it', hint: 'Repairs within 4 hours', icon: 'wrench', order: 1, active: true, responseLabel: 'Within 4 hours', updatedAt: nowIso },
  { id: 'home', name: 'Home care', hint: 'Scheduled cleaning', icon: 'sparkles', order: 2, active: true, responseLabel: 'Scheduled', updatedAt: nowIso },
  { id: 'beauty', name: 'Beauty', hint: 'At home, for events', icon: 'star', order: 3, active: true, responseLabel: 'Usually within 1 hour', updatedAt: nowIso },
];

const ZONES = [
  {
    id: 'puttur-central',
    name: 'Puttur',
    center: { lat: 12.7596, lng: 75.2022 },
    radiusM: 8000,
    activeCategories: ['fix', 'home', 'beauty'],
    active: true,
    updatedAt: nowIso,
  },
];

const SERVICES = [
  { id: 'plumb', category: 'fix', name: 'Plumbing', desc: 'Leaks, taps, pipes, and bathroom fittings.', details: 'Inspection and repair of leaking taps, clogged drains, flush tanks, and minor pipework.', unit: 'visit', basePricePaise: 19900, minQty: 1, maxQty: 1, durationMinutes: 60, requiredSkills: ['plumbing'], zones: ['puttur-central'], isAddon: false, popular: true, published: true, archived: false, image: '/images/services/plumb.jpg', version: 1, updatedAt: nowIso },
  { id: 'elec', category: 'fix', name: 'Electrical', desc: 'Switches, fans, lights, and MCB checks.', details: 'Troubleshooting and repair of switches, sockets, ceiling fans, tube lights, and board trips.', unit: 'visit', basePricePaise: 19900, minQty: 1, maxQty: 1, durationMinutes: 60, requiredSkills: ['electrical'], zones: ['puttur-central'], isAddon: false, popular: true, published: true, archived: false, image: '/images/services/elec.jpg', version: 1, updatedAt: nowIso },
  { id: 'appl', category: 'fix', name: 'Appliance repair', desc: 'Washing machines, fridges, and mixers.', details: 'Diagnostic visit and minor repair for common home appliances.', unit: 'visit', basePricePaise: 34900, minQty: 1, maxQty: 1, durationMinutes: 90, requiredSkills: ['appliance'], zones: ['puttur-central'], isAddon: false, popular: false, published: true, archived: false, image: '/images/services/appl.jpg', version: 1, updatedAt: nowIso },
  { id: 'tank', category: 'fix', name: 'Water tank cleaning', desc: 'Overhead and sump tank scrubbing.', details: 'Complete draining, sludge removal, high-pressure scrubbing, and rinsing.', unit: 'job', basePricePaise: 89900, minQty: 1, maxQty: 1, durationMinutes: 120, requiredSkills: ['tank_cleaning'], zones: ['puttur-central'], isAddon: false, popular: false, published: true, archived: false, image: '/images/services/tank.jpg', version: 1, updatedAt: nowIso },
  { id: 'deep', category: 'home', name: 'Deep cleaning (full home)', desc: 'Floors, bathrooms, kitchen, and cobwebs.', details: 'Thorough top-to-bottom cleaning for standard 2BHK or 3BHK homes.', unit: 'job', basePricePaise: 250000, minQty: 1, maxQty: 1, durationMinutes: 240, requiredSkills: ['cleaning'], zones: ['puttur-central'], isAddon: false, popular: true, published: true, archived: false, image: '/images/services/deep.jpg', version: 1, updatedAt: nowIso },
  { id: 'kitchen', category: 'home', name: 'Kitchen deep cleaning', desc: 'Degreasing tiles, chimney exterior, and sink.', details: 'Removes grease and grime from stove area, tiles, cabinets, and sink.', unit: 'job', basePricePaise: 99900, minQty: 1, maxQty: 1, durationMinutes: 120, requiredSkills: ['cleaning'], zones: ['puttur-central'], isAddon: false, popular: false, published: true, archived: false, image: '/images/services/kitchen.jpg', version: 1, updatedAt: nowIso },
  { id: 'sofa', category: 'home', name: 'Sofa cleaning', desc: 'Dry vacuuming and foam shampoo per seat.', details: 'Fabric-safe vacuuming followed by foam shampoo extraction.', unit: 'seat', basePricePaise: 30000, minQty: 1, maxQty: 15, durationMinutes: 60, requiredSkills: ['cleaning'], zones: ['puttur-central'], isAddon: false, popular: false, published: true, archived: false, image: '/images/services/sofa.svg', version: 1, updatedAt: nowIso },
  { id: 'carpet', category: 'home', name: 'Carpet and mattress', desc: 'Deep vacuuming and stain care per piece.', details: 'Dust-mite extraction, dry vacuuming, and mild spot treatment.', unit: 'piece', basePricePaise: 40000, minQty: 1, maxQty: 10, durationMinutes: 60, requiredSkills: ['cleaning'], zones: ['puttur-central'], isAddon: false, popular: false, published: true, archived: false, image: '/images/services/carpet.jpg', version: 1, updatedAt: nowIso },
  { id: 'window', category: 'home', name: 'Window and glass', desc: 'Tracks, frames, and streak-free panes.', details: 'Cleans window tracks, grilles, frames, and interior glass panes.', unit: 'job', basePricePaise: 39900, minQty: 1, maxQty: 1, durationMinutes: 90, requiredSkills: ['cleaning'], zones: ['puttur-central'], isAddon: false, popular: false, published: true, archived: false, image: '/images/services/window.svg', version: 1, updatedAt: nowIso },
  { id: 'guest', category: 'beauty', name: 'Guest makeup', desc: 'Natural or festive look at home.', details: 'Event-ready makeup application at your home. Priced per person.', unit: 'person', basePricePaise: 80000, minQty: 1, maxQty: 20, durationMinutes: 60, requiredSkills: ['makeup'], zones: ['puttur-central'], isAddon: false, popular: true, published: true, archived: false, image: '/images/services/guest.svg', version: 1, updatedAt: nowIso },
  { id: 'bridal', category: 'beauty', name: 'Bridal makeup', desc: 'Full bridal look with trial consultation.', details: 'Complete bridal makeup package at your venue or home.', unit: 'booking', basePricePaise: 500000, minQty: 1, maxQty: 1, durationMinutes: 180, requiredSkills: ['bridal_makeup'], zones: ['puttur-central'], isAddon: false, popular: false, published: true, archived: false, image: '/images/services/bridal.svg', version: 1, updatedAt: nowIso },
  { id: 'mens', category: 'beauty', name: "Men's grooming", desc: 'Haircut, beard trim, and quick clean-up.', details: 'At-home grooming session including haircut and beard styling.', unit: 'person', basePricePaise: 40000, minQty: 1, maxQty: 10, durationMinutes: 45, requiredSkills: ['grooming'], zones: ['puttur-central'], isAddon: false, popular: false, published: true, archived: false, image: '/images/services/mens.svg', version: 1, updatedAt: nowIso },
  { id: 'facial', category: 'beauty', name: 'Facial at home', desc: 'Cleansing, exfoliation, and relaxing massage.', details: 'Multi-step facial tailored to your skin type.', unit: 'person', basePricePaise: 60000, minQty: 1, maxQty: 5, durationMinutes: 60, requiredSkills: ['facial'], zones: ['puttur-central'], isAddon: false, popular: false, published: true, archived: false, image: '/images/services/facial.svg', version: 1, updatedAt: nowIso },
  { id: 'hair', category: 'beauty', name: 'Hair styling', desc: 'Blow-dry, curls, or traditional bun.', details: 'Event hair styling including blow-dry, curls, or classic bun.', unit: 'booking', basePricePaise: 20000, minQty: 1, maxQty: 1, durationMinutes: 45, requiredSkills: ['hair'], zones: ['puttur-central'], isAddon: true, popular: false, published: true, archived: false, image: '/images/services/hair.svg', version: 1, updatedAt: nowIso },
  { id: 'drape', category: 'beauty', name: 'Saree draping', desc: 'Neat pleats and pinned pallu.', details: 'Professional saree draping with crisp pleats and secure pinning.', unit: 'saree', basePricePaise: 15000, minQty: 1, maxQty: 20, durationMinutes: 30, requiredSkills: ['draping'], zones: ['puttur-central'], isAddon: true, popular: false, published: true, archived: false, image: '/images/services/drape.svg', version: 1, updatedAt: nowIso },
  { id: 'mehendi', category: 'beauty', name: 'Mehendi', desc: 'Natural henna for palms and wrists.', details: 'Freshly prepared natural henna for festive or wedding occasions.', unit: 'booking', basePricePaise: 80000, minQty: 1, maxQty: 1, durationMinutes: 90, requiredSkills: ['mehendi'], zones: ['puttur-central'], isAddon: true, popular: false, published: true, archived: false, image: '/images/services/mehendi.svg', version: 1, updatedAt: nowIso },
  { id: 'jewel', category: 'beauty', name: 'Jewellery rental', desc: 'Traditional sets for event day use.', details: 'Curated traditional necklace and earring set rented for the event day.', unit: 'piece', basePricePaise: 30000, minQty: 1, maxQty: 10, durationMinutes: 15, requiredSkills: ['rental'], zones: ['puttur-central'], isAddon: true, popular: false, published: true, archived: false, image: '/images/services/jewel.svg', version: 1, updatedAt: nowIso },
];

const COUPONS = [
  {
    id: 'welcome50',
    code: 'WELCOME50',
    description: '₹50 off · minimum order ₹500',
    type: 'flat',
    value: 5000,
    minOrderPaise: 50000,
    serviceScope: [],
    validFrom: nowIso,
    validTo: new Date(Date.now() + 365 * 86400000).toISOString(),
    usesLeft: 1000,
    totalUsesLimit: 1000,
    perUserLimit: 1,
    fundingSource: 'platform',
    monthlyBudgetPaise: 5000000,
    monthlySpentPaise: 0,
    active: true,
    updatedAt: nowIso,
  },
];

const COMMISSION_RULES = [
  {
    id: 'default-banded',
    name: 'Default banded commission',
    ruleType: 'banded_percent',
    params: { baseUpToPaise: 300000, baseCommissionPaise: 50000, abovePercent: 15 },
    effectiveFrom: nowIso,
    status: 'published',
    version: 1,
    createdBy: 'seed',
    updatedAt: nowIso,
  },
];

async function run() {
  const batch = db.batch();
  batch.set(db.doc('config/app'), APP_CONFIG);
  batch.set(db.doc('config/catalogueMeta'), { version: 1, updatedAt: nowIso });
  for (const cat of CATEGORIES) batch.set(db.doc(`categories/${cat.id}`), cat);
  for (const z of ZONES) batch.set(db.doc(`zones/${z.id}`), z);
  for (const s of SERVICES) batch.set(db.doc(`services/${s.id}`), s);
  for (const c of COUPONS) batch.set(db.doc(`coupons/${c.id}`), c);
  for (const r of COMMISSION_RULES) batch.set(db.doc(`commissionRules/${r.id}`), r);
  await batch.commit();
  console.log(`Seeded ${projectId} successfully.`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
