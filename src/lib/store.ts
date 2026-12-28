'use client';

import { Booking, SEED_BOOKINGS } from './data';

const KEYS = {
  bookings: 'pingme.bookings',
  draft: 'pingme.draft',
  lastBooking: 'pingme.lastBooking',
  tickets: 'pingme.tickets',
  consent: 'pingme.consent',
} as const;

export interface BookingDraft {
  serviceId: string;
  qty: number;
  date: string;
  slot: string;
  addressId: string;
  addressText: string;
  addonIds: string[];
}

export interface SupportTicket {
  id: string;
  bookingId: string;
  issueType: string;
  description: string;
  createdAt: string;
}

export interface ConsentState {
  offers: boolean;
}

function readJson<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function getBookings(): Booking[] {
  const existing = readJson<Booking[]>(KEYS.bookings);
  if (existing && Array.isArray(existing)) {
    return existing;
  }
  writeJson(KEYS.bookings, SEED_BOOKINGS);
  return SEED_BOOKINGS;
}

export function getBooking(id: string): Booking | undefined {
  return getBookings().find((b) => b.id === id);
}

export function addBooking(booking: Booking): void {
  const current = getBookings();
  const next = [booking, ...current];
  writeJson(KEYS.bookings, next);
  writeJson(KEYS.lastBooking, booking);
}

export function patchBooking(id: string, partial: Partial<Booking>): Booking | undefined {
  const current = getBookings();
  let updated: Booking | undefined;
  const next = current.map((b) => {
    if (b.id === id) {
      updated = { ...b, ...partial };
      return updated;
    }
    return b;
  });
  writeJson(KEYS.bookings, next);
  return updated;
}

export function getLastBooking(): Booking | null {
  return readJson<Booking>(KEYS.lastBooking);
}

export function getDraft(): BookingDraft | null {
  return readJson<BookingDraft>(KEYS.draft);
}

export function setDraft(draft: BookingDraft): void {
  writeJson(KEYS.draft, draft);
}

export function clearDraft(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(KEYS.draft);
  } catch {
    // Ignore
  }
}

export function getTickets(): SupportTicket[] {
  return readJson<SupportTicket[]>(KEYS.tickets) ?? [];
}

export function addTicket(ticket: SupportTicket): void {
  const current = getTickets();
  writeJson(KEYS.tickets, [ticket, ...current]);
}

export function getConsent(): ConsentState {
  return readJson<ConsentState>(KEYS.consent) ?? { offers: false };
}

export function setConsent(consent: ConsentState): void {
  writeJson(KEYS.consent, consent);
}
