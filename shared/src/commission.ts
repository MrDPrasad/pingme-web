import { CommissionRuleDoc } from './types';

export interface CommissionResult {
  commissionPaise: number;
  providerPayoutPaise: number;
  ruleVersion: number;
  ruleId: string;
  ruleType: CommissionRuleDoc['ruleType'];
}

export function computeCommission(
  rule: CommissionRuleDoc,
  grossAmountPaise: number,
  unitQty: number
): CommissionResult {
  const safeGross = Math.max(0, Math.round(grossAmountPaise));
  const safeQty = Math.max(1, Math.round(unitQty));
  let commission = 0;

  switch (rule.ruleType) {
    case 'flat_booking': {
      commission = Math.round(rule.params.flatAmountPaise ?? 0);
      break;
    }
    case 'per_person':
    case 'per_saree':
    case 'per_piece': {
      commission = Math.round((rule.params.perUnitPaise ?? 0) * safeQty);
      break;
    }
    case 'percent_with_min': {
      const pct = rule.params.percent ?? 0;
      const pctAmount = Math.round((safeGross * pct) / 100);
      const minAmount = Math.round(rule.params.minCommissionPaise ?? 0);
      commission = Math.max(pctAmount, minAmount);
      break;
    }
    case 'banded_percent': {
      const baseUpTo = Math.round(rule.params.baseUpToPaise ?? 0);
      const baseCommission = Math.round(rule.params.baseCommissionPaise ?? 0);
      const abovePercent = rule.params.abovePercent ?? 0;
      if (safeGross <= baseUpTo) {
        commission = baseCommission;
      } else {
        const excess = safeGross - baseUpTo;
        commission = baseCommission + Math.round((excess * abovePercent) / 100);
      }
      break;
    }
  }

  const clampedCommission = Math.max(0, Math.min(commission, safeGross));
  return {
    commissionPaise: clampedCommission,
    providerPayoutPaise: safeGross - clampedCommission,
    ruleVersion: rule.version,
    ruleId: rule.id,
    ruleType: rule.ruleType,
  };
}
