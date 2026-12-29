import { CancellationWindowRule } from './types';

export interface RefundPreview {
  eligible: boolean;
  hoursBeforeSlot: number;
  refundPercent: number;
  refundPaise: number;
  appliedRuleLabel: string;
}

export function calculateRefundEligibility(
  totalPaidPaise: number,
  slotStartIso: string,
  nowIso: string,
  windows: readonly CancellationWindowRule[]
): RefundPreview {
  const slotMs = new Date(slotStartIso).getTime();
  const nowMs = new Date(nowIso).getTime();
  const hoursBeforeSlot = (slotMs - nowMs) / (1000 * 60 * 60);

  const sorted = [...windows].sort((a, b) => b.minHoursBefore - a.minHoursBefore);
  const matched = sorted.find((w) => hoursBeforeSlot >= w.minHoursBefore);

  if (!matched || matched.refundPercent <= 0) {
    return {
      eligible: false,
      hoursBeforeSlot: Math.round(hoursBeforeSlot * 10) / 10,
      refundPercent: 0,
      refundPaise: 0,
      appliedRuleLabel: matched?.label ?? 'Non-refundable inside cancellation window',
    };
  }

  const refundPaise = Math.round((Math.max(0, totalPaidPaise) * matched.refundPercent) / 100);
  return {
    eligible: refundPaise > 0,
    hoursBeforeSlot: Math.round(hoursBeforeSlot * 10) / 10,
    refundPercent: matched.refundPercent,
    refundPaise,
    appliedRuleLabel: matched.label,
  };
}

export function addWorkingDaysIso(startIso: string, workingDays: number): string {
  const d = new Date(startIso);
  let remaining = Math.max(0, workingDays);
  while (remaining > 0) {
    d.setDate(d.getDate() + 1);
    const day = d.getDay();
    if (day !== 0 && day !== 6) {
      remaining -= 1;
    }
  }
  return d.toISOString().slice(0, 10);
}
