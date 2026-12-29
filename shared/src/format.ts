export function inr(rupees: number): string {
  const safe = Number.isFinite(rupees) ? rupees : 0;
  return `₹${Math.round(safe).toLocaleString('en-IN')}`;
}

export function paiseToInr(paise: number): number {
  return Math.round(paise) / 100;
}

export function inrToPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

export function paiseToInrString(paise: number): string {
  const rupees = paiseToInr(paise);
  if (Number.isInteger(rupees)) {
    return inr(rupees);
  }
  return `₹${rupees.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '••••';
  const last4 = digits.slice(-4);
  return `+91 •••• •• ${last4}`;
}

export function formatShortDate(isoOrDate: string): string {
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getTodayIsoDate(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseSlotStartIso(date: string, slot: string): string {
  // Expects slot like "9 AM – 12 PM" or "12 PM - 4 PM"
  const match = slot.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/i);
  let hours = 9;
  let minutes = 0;
  if (match) {
    hours = parseInt(match[1], 10);
    minutes = match[2] ? parseInt(match[2], 10) : 0;
    const period = match[3].toUpperCase();
    if (period === 'PM' && hours !== 12) hours += 12;
    if (period === 'AM' && hours === 12) hours = 0;
  }
  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  // India Standard Time offset (+05:30)
  return new Date(`${date}T${hh}:${mm}:00+05:30`).toISOString();
}
