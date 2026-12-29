import { BookingStatus, UserRole } from './types';

export const BOOKING_TRANSITIONS: Record<BookingStatus, readonly BookingStatus[]> = {
  draft: ['pending_payment', 'cancelled', 'expired'],
  pending_payment: ['matching', 'cancelled', 'expired'],
  matching: ['confirmed', 'cancelled', 'expired', 'disputed'],
  confirmed: ['en_route', 'cancelled', 'matching', 'disputed'],
  en_route: ['arrived', 'cancelled', 'disputed'],
  arrived: ['in_progress', 'cancelled', 'disputed'],
  in_progress: ['completed', 'disputed'],
  completed: ['rated', 'settled', 'disputed', 'refunded'],
  rated: ['settled', 'disputed', 'refunded'],
  settled: ['disputed', 'refunded'],
  cancelled: ['refunded'],
  expired: [],
  disputed: ['completed', 'refunded', 'cancelled', 'settled'],
  refunded: [],
};

export const TERMINAL_BOOKING_STATUSES: readonly BookingStatus[] = [
  'expired',
  'refunded',
] as const;

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  draft: 'Draft',
  pending_payment: 'Pending payment',
  matching: 'Matching',
  confirmed: 'Confirmed',
  en_route: 'On the way',
  arrived: 'Arrived',
  in_progress: 'In progress',
  completed: 'Completed',
  rated: 'Rated',
  settled: 'Settled',
  cancelled: 'Cancelled',
  expired: 'Expired',
  disputed: 'Disputed',
  refunded: 'Refunded',
};

export const TIMELINE_STEPS: readonly string[] = [
  'Booking received',
  'Provider matched',
  'On the way',
  'Arrived',
  'In progress',
  'Completed',
] as const;

export function getBookingStep(status: BookingStatus): number {
  switch (status) {
    case 'draft':
    case 'pending_payment':
      return 0;
    case 'matching':
      return 1;
    case 'confirmed':
      return 2;
    case 'en_route':
      return 3;
    case 'arrived':
      return 4;
    case 'in_progress':
      return 5;
    case 'completed':
    case 'rated':
    case 'settled':
    case 'refunded':
      return 6;
    case 'cancelled':
    case 'expired':
    case 'disputed':
      return 1;
  }
}

export function canTransitionBooking(
  from: BookingStatus,
  to: BookingStatus
): boolean {
  if (from === to) return false;
  return BOOKING_TRANSITIONS[from].includes(to);
}

export function assertBookingTransition(
  from: BookingStatus,
  to: BookingStatus,
  actorRole?: UserRole | 'system' | 'webhook'
): void {
  if (!canTransitionBooking(from, to)) {
    throw new Error(`Invalid booking transition from "${from}" to "${to}".`);
  }

  if (!actorRole) return;

  if (actorRole === 'customer') {
    const allowed: readonly BookingStatus[] = ['pending_payment', 'cancelled', 'rated', 'disputed'];
    if (!allowed.includes(to)) {
      throw new Error(`Role "customer" cannot transition booking to "${to}".`);
    }
  }

  if (actorRole === 'provider') {
    const allowed: readonly BookingStatus[] = ['confirmed', 'en_route', 'arrived', 'in_progress', 'completed', 'disputed'];
    if (!allowed.includes(to)) {
      throw new Error(`Role "provider" cannot transition booking to "${to}".`);
    }
  }
}

export function isLiveLocationAllowed(status: BookingStatus): boolean {
  return status === 'en_route' || status === 'in_progress';
}
