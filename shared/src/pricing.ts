import {
  MULTIPLIABLE_UNITS,
  PriceRuleDoc,
  QuoteLineItem,
  QuoteResult,
  ServiceDoc,
  ServiceUnit,
} from './types';

export function isMultipliableUnit(unit: ServiceUnit): boolean {
  return MULTIPLIABLE_UNITS.includes(unit);
}

export function resolveActivePriceRule(
  serviceId: string,
  rules: readonly PriceRuleDoc[],
  targetIso: string
): PriceRuleDoc | undefined {
  const targetMs = new Date(targetIso).getTime();
  if (Number.isNaN(targetMs)) return undefined;

  const matching = rules
    .filter((r) => {
      if (r.serviceId !== serviceId || r.status !== 'published') return false;
      const fromMs = new Date(r.effectiveFrom).getTime();
      const toMs = new Date(r.effectiveTo).getTime();
      if (Number.isNaN(fromMs) || Number.isNaN(toMs)) return false;
      return targetMs >= fromMs && targetMs <= toMs;
    })
    .sort((a, b) => b.version - a.version);

  return matching[0];
}

export interface ComputeQuoteInput {
  service: ServiceDoc;
  addons: readonly ServiceDoc[];
  qty: number;
  priceRules: readonly PriceRuleDoc[];
  targetIso: string;
  discountPaise?: number;
  appliedCouponCode?: string;
}

export function computeQuote(input: ComputeQuoteInput): QuoteResult {
  const {
    service,
    addons,
    qty,
    priceRules,
    targetIso,
    discountPaise = 0,
    appliedCouponCode,
  } = input;

  if (!Number.isInteger(qty) || qty < service.minQty || qty > service.maxQty) {
    throw new Error(
      `Quantity for "${service.name}" must be between ${service.minQty} and ${service.maxQty}.`
    );
  }

  const lines: QuoteLineItem[] = [];
  const priceRuleVersions: Record<string, number> = {};
  let surchargesPaise = 0;

  const mainRule = resolveActivePriceRule(service.id, priceRules, targetIso);
  let mainUnitPrice = service.basePricePaise;
  if (mainRule) {
    priceRuleVersions[service.id] = mainRule.version;
    if (mainRule.overrideBasePricePaise !== undefined) {
      mainUnitPrice = mainRule.overrideBasePricePaise;
    }
    if (mainRule.seasonMultiplier !== undefined) {
      mainUnitPrice = Math.round(mainUnitPrice * mainRule.seasonMultiplier);
    }
    if (mainRule.flatSurchargePaise !== undefined) {
      surchargesPaise += mainRule.flatSurchargePaise;
    }
  }

  const mainQty = isMultipliableUnit(service.unit) ? qty : 1;
  lines.push({
    serviceId: service.id,
    name: service.name,
    qty: mainQty,
    unit: service.unit,
    unitPricePaise: mainUnitPrice,
    amountPaise: mainUnitPrice * mainQty,
    isAddon: false,
    priceRuleVersion: mainRule?.version,
  });

  const seenAddons = new Set<string>([service.id]);
  for (const addon of addons) {
    if (seenAddons.has(addon.id)) continue;
    seenAddons.add(addon.id);

    const addonRule = resolveActivePriceRule(addon.id, priceRules, targetIso);
    let addonUnitPrice = addon.basePricePaise;
    if (addonRule) {
      priceRuleVersions[addon.id] = addonRule.version;
      if (addonRule.overrideBasePricePaise !== undefined) {
        addonUnitPrice = addonRule.overrideBasePricePaise;
      }
      if (addonRule.seasonMultiplier !== undefined) {
        addonUnitPrice = Math.round(addonUnitPrice * addonRule.seasonMultiplier);
      }
      if (addonRule.flatSurchargePaise !== undefined) {
        surchargesPaise += addonRule.flatSurchargePaise;
      }
    }

    const addonQty = isMultipliableUnit(addon.unit) ? qty : 1;
    lines.push({
      serviceId: addon.id,
      name: addon.name,
      qty: addonQty,
      unit: addon.unit,
      unitPricePaise: addonUnitPrice,
      amountPaise: addonUnitPrice * addonQty,
      isAddon: true,
      priceRuleVersion: addonRule?.version,
    });
  }

  const subtotalPaise = lines.reduce((sum, line) => sum + line.amountPaise, 0);
  const grossPaise = subtotalPaise + surchargesPaise;
  const clampedDiscount = Math.max(0, Math.min(Math.round(discountPaise), grossPaise));
  const totalPaise = Math.max(0, grossPaise - clampedDiscount);

  return {
    lines,
    subtotalPaise,
    surchargesPaise,
    discountPaise: clampedDiscount,
    totalPaise,
    appliedCouponCode: clampedDiscount > 0 ? appliedCouponCode : undefined,
    priceRuleVersions,
    quotedAt: targetIso,
  };
}
