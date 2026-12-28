export type CategoryId = 'fix' | 'home' | 'beauty';

export type ServiceUnit =
  | 'visit'
  | 'job'
  | 'person'
  | 'seat'
  | 'piece'
  | 'saree'
  | 'booking';

export interface Service {
  id: string;
  cat: CategoryId;
  name: string;
  desc: string;
  details: string;
  price: number;
  unit: ServiceUnit;
  image: string;
  popular?: boolean;
  addon?: boolean;
}

export interface Category {
  id: CategoryId;
  label: string;
  hint: string;
}

export interface Address {
  id: string;
  label: string;
  text: string;
  landmark: string;
}

export type BookingStatus =
  | 'Matching'
  | 'Confirmed'
  | 'On the way'
  | 'In progress'
  | 'Completed'
  | 'Cancelled';

export interface Booking {
  id: string;
  serviceId: string;
  serviceName: string;
  date: string;
  slot: string;
  addressText: string;
  qty: number;
  addonIds: string[];
  couponCode?: string;
  discount?: number;
  total: number;
  status: BookingStatus;
  step: number;
  provider?: string;
}

export interface Coupon {
  code: string;
  discount: number;
  minOrder: number;
  description: string;
  active: boolean;
}

export const CATEGORIES: Category[] = [
  { id: 'fix', label: 'Fix-it', hint: 'Repairs within 4 hours' },
  { id: 'home', label: 'Home care', hint: 'Scheduled cleaning' },
  { id: 'beauty', label: 'Beauty', hint: 'At home, for events' },
];

export const SERVICES: Service[] = [
  {
    id: 'plumb',
    cat: 'fix',
    name: 'Plumbing',
    desc: 'Leaks, taps, pipes, and bathroom fittings.',
    details:
      'Covers inspection and repair of leaking taps, clogged drains, flush tanks, and minor pipework. Spare parts, if needed, are billed separately at actuals with your approval.',
    price: 199,
    unit: 'visit',
    image: '/images/services/plumb.jpg',
    popular: true,
  },
  {
    id: 'elec',
    cat: 'fix',
    name: 'Electrical',
    desc: 'Switches, fans, lights, and MCB checks.',
    details:
      'Covers troubleshooting and repair of switches, sockets, ceiling fans, tube lights, and distribution board trips. Replacement components are billed separately at actuals.',
    price: 199,
    unit: 'visit',
    image: '/images/services/elec.jpg',
    popular: true,
  },
  {
    id: 'appl',
    cat: 'fix',
    name: 'Appliance repair',
    desc: 'Washing machines, fridges, and mixers.',
    details:
      'Diagnostic visit and minor repair for common home appliances including washing machines, refrigerators, microwaves, and mixers. Major spare parts are quoted before replacement.',
    price: 349,
    unit: 'visit',
    image: '/images/services/appl.jpg',
  },
  {
    id: 'tank',
    cat: 'fix',
    name: 'Water tank cleaning',
    desc: 'Overhead and sump tank scrubbing.',
    details:
      'Complete draining, sludge removal, high-pressure scrubbing, and rinsing for residential overhead or sump tanks up to 1,500 litres.',
    price: 899,
    unit: 'job',
    image: '/images/services/tank.jpg',
  },
  {
    id: 'deep',
    cat: 'home',
    name: 'Deep cleaning (full home)',
    desc: 'Floors, bathrooms, kitchen, and cobwebs.',
    details:
      'Thorough top-to-bottom cleaning of bedrooms, living areas, bathrooms, kitchen surfaces, balconies, and windows for a standard 2BHK or 3BHK home.',
    price: 2500,
    unit: 'job',
    image: '/images/services/deep.jpg',
    popular: true,
  },
  {
    id: 'kitchen',
    cat: 'home',
    name: 'Kitchen deep cleaning',
    desc: 'Degreasing tiles, chimney exterior, and sink.',
    details:
      'Removes grease and grime from stove area, backsplash tiles, cabinet exteriors, exhaust fan, and sink fittings using safe household degreasers.',
    price: 999,
    unit: 'job',
    image: '/images/services/kitchen.jpg',
  },
  {
    id: 'sofa',
    cat: 'home',
    name: 'Sofa cleaning',
    desc: 'Dry vacuuming and foam shampoo per seat.',
    details:
      'Fabric-safe dry vacuuming followed by foam shampoo extraction and spot treatment to lift dust and everyday stains. Priced per seat.',
    price: 300,
    unit: 'seat',
    image: '/images/services/sofa.svg',
  },
  {
    id: 'carpet',
    cat: 'home',
    name: 'Carpet and mattress',
    desc: 'Deep vacuuming and stain care per piece.',
    details:
      'Dust-mite extraction, dry vacuuming, and mild spot treatment for carpets, rugs, or mattresses. Priced per piece.',
    price: 400,
    unit: 'piece',
    image: '/images/services/carpet.jpg',
  },
  {
    id: 'window',
    cat: 'home',
    name: 'Window and glass',
    desc: 'Tracks, frames, and streak-free panes.',
    details:
      'Cleans window tracks, grilles, frames, and interior glass panes across the home for a clear finish.',
    price: 399,
    unit: 'job',
    image: '/images/services/window.svg',
  },
  {
    id: 'guest',
    cat: 'beauty',
    name: 'Guest makeup',
    desc: 'Natural or festive look at home.',
    details:
      'Event-ready makeup application at your home using skin-prepped base, eye definition, and long-wear finish. Priced per person.',
    price: 800,
    unit: 'person',
    image: '/images/services/guest.svg',
    popular: true,
  },
  {
    id: 'bridal',
    cat: 'beauty',
    name: 'Bridal makeup',
    desc: 'Full bridal look with trial consultation.',
    details:
      'Complete bridal makeup package at your venue or home, including skin prep, HD finish, and touch-up guidance.',
    price: 5000,
    unit: 'booking',
    image: '/images/services/bridal.svg',
  },
  {
    id: 'mens',
    cat: 'beauty',
    name: "Men's grooming",
    desc: 'Haircut, beard trim, and quick clean-up.',
    details:
      'At-home grooming session including haircut, beard styling, and basic face clean-up. Priced per person.',
    price: 400,
    unit: 'person',
    image: '/images/services/mens.svg',
  },
  {
    id: 'facial',
    cat: 'beauty',
    name: 'Facial at home',
    desc: 'Cleansing, exfoliation, and relaxing massage.',
    details:
      'Multi-step facial tailored to your skin type with gentle cleansing, steam, exfoliation, mask, and facial massage.',
    price: 600,
    unit: 'person',
    image: '/images/services/facial.svg',
  },
  {
    id: 'hair',
    cat: 'beauty',
    name: 'Hair styling',
    desc: 'Blow-dry, curls, or traditional bun.',
    details:
      'Event hair styling including blow-dry, soft curls, braids, or classic bun setting. Pins and basic spray included.',
    price: 200,
    unit: 'booking',
    image: '/images/services/hair.svg',
    addon: true,
  },
  {
    id: 'drape',
    cat: 'beauty',
    name: 'Saree draping',
    desc: 'Neat pleats and pinned pallu.',
    details:
      'Professional saree draping with crisp pleats and secure pinning for weddings or family functions. Priced per saree.',
    price: 150,
    unit: 'saree',
    image: '/images/services/drape.svg',
    addon: true,
  },
  {
    id: 'mehendi',
    cat: 'beauty',
    name: 'Mehendi',
    desc: 'Natural henna for palms and wrists.',
    details:
      'Freshly prepared natural henna application for festive or wedding occasions, covering both hands up to the wrist.',
    price: 800,
    unit: 'booking',
    image: '/images/services/mehendi.svg',
    addon: true,
  },
  {
    id: 'jewel',
    cat: 'beauty',
    name: 'Jewellery rental',
    desc: 'Traditional sets for event day use.',
    details:
      'Curated traditional necklace and earring set rented for the event day with doorstep pickup after use. Priced per piece.',
    price: 300,
    unit: 'piece',
    image: '/images/services/jewel.svg',
    addon: true,
  },
];

export const SLOTS = ['9 AM – 12 PM', '12 PM – 4 PM', '4 PM – 8 PM'];

export const ADDRESSES: Address[] = [
  {
    id: 'home',
    label: 'Home',
    text: 'Near Bus Stand, Puttur, Karnataka',
    landmark: 'Opposite the bank',
  },
];

export const SEED_BOOKINGS: Booking[] = [
  {
    id: 'HH1042',
    serviceId: 'plumb',
    serviceName: 'Plumbing',
    date: '2027-01-02',
    slot: '9 AM – 12 PM',
    addressText: 'Near Bus Stand, Puttur, Karnataka',
    qty: 1,
    addonIds: [],
    total: 199,
    status: 'Confirmed',
    step: 2,
    provider: 'Ravi',
  },
  {
    id: 'HH1037',
    serviceId: 'deep',
    serviceName: 'Deep cleaning (full home)',
    date: '2026-12-20',
    slot: '12 PM – 4 PM',
    addressText: 'Near Bus Stand, Puttur, Karnataka',
    qty: 1,
    addonIds: [],
    total: 2500,
    status: 'Completed',
    step: 5,
    provider: 'CleanPro team',
  },
];

export const COUPONS: Coupon[] = [
  {
    code: 'WELCOME50',
    discount: 50,
    minOrder: 500,
    description: '₹50 off · minimum order ₹500 · valid 30 days',
    active: true,
  },
];

export function getServiceById(id: string): Service | undefined {
  return SERVICES.find((s) => s.id === id);
}

export function getCategoryById(id: string): Category | undefined {
  return CATEGORIES.find((c) => c.id === id);
}
