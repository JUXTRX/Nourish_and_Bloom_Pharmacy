/**
 * MVC Model Layer — KES Price Positioning, Rounding & Loyalty Calculations
 * Shared by both the React admin preview and the Node.js SQLite backend.
 */
import type {
  InternalPricingRecord,
  LoyaltyTier,
  PricingRuleSource,
} from './types.ts';

/** Formats numeric amounts as rounded Kenyan Shillings (KES). */
export function formatKES(amount: number): string {
  return `KES ${Math.round(amount).toLocaleString('en-KE')}`;
}

/**
 * Market uplift by chain register price band:
 * (0.0, 650.0]    -> 1.385
 * (650.0, 1184.0] -> 1.390
 * (1184.0, 2261.5]-> 1.293
 * (2261.5, +]     -> 1.169
 */
export function getMarketUpliftForBand(registerPrice: number): number {
  if (registerPrice <= 650) return 1.385;
  if (registerPrice <= 1184) return 1.39;
  if (registerPrice <= 2261.5) return 1.293;
  return 1.169;
}

/**
 * Nourish & Bloom rounding rule:
 * Under KES 100 -> nearest KES 1
 * Under KES 1,000 -> nearest KES 5
 * KES 1,000+ -> nearest KES 10
 */
export function roundToKesBand(
  value: number,
  mode: 'down' | 'up' | 'nearest' = 'nearest',
): number {
  const safe = Math.max(1, value);
  const step = safe < 100 ? 1 : safe < 1000 ? 5 : 10;
  if (mode === 'down') return Math.max(1, Math.floor(safe / step) * step);
  if (mode === 'up') return Math.max(1, Math.ceil(safe / step) * step);
  return Math.max(1, Math.round(safe / step) * step);
}

/**
 * In-store list price: System price / 0.90, rounded up so a 10% client discount
 * returns cleanly to the system price.
 */
export function computeInStoreListPrice(systemPrice: number): number {
  return roundToKesBand(systemPrice / 0.9, 'up');
}

export interface PricePositioningInput {
  registerPrice?: number;
  registerCost?: number;
  goodlifePrice?: number;
  pharmaplusPrice?: number;
  fallbackPrice?: number;
}

/**
 * Computes internal Nourish & Bloom price positioning using competitor benchmarks,
 * market band uplifts, rounding ceilings, and 20% indicative margin-risk checks.
 */
export function computeNourishPricePositioning(
  input: PricePositioningInput,
): Omit<InternalPricingRecord, 'productId'> {
  const regPrice =
    input.registerPrice && input.registerPrice > 0
      ? input.registerPrice
      : undefined;
  const regCost =
    input.registerCost && input.registerCost > 0
      ? input.registerCost
      : undefined;
  const gl =
    input.goodlifePrice && input.goodlifePrice > 0
      ? input.goodlifePrice
      : undefined;
  const pp =
    input.pharmaplusPrice && input.pharmaplusPrice > 0
      ? input.pharmaplusPrice
      : undefined;

  let systemPrice = input.fallbackPrice && input.fallbackPrice > 0 ? input.fallbackPrice : 500;
  let source: PricingRuleSource = 'manual';
  let bandUplift: number | undefined;
  let guidanceNote = 'Direct retail system price.';

  if (gl !== undefined && pp !== undefined) {
    source = 'both_checked';
    if (pp < gl) {
      // Price between them: 1–3% under GoodLife and never under Pharmaplus
      const candidate = roundToKesBand(gl * 0.98, 'down');
      const clamped = Math.max(pp, Math.min(candidate, gl * 0.99));
      systemPrice = Math.max(pp, roundToKesBand(clamped, 'down'));
      guidanceNote = 'Priced 1–3% below upper benchmark, floored at lower benchmark.';
    } else {
      // Pharmaplus at or above GoodLife: match GoodLife
      systemPrice = roundToKesBand(gl, 'down');
      guidanceNote = 'Matched lower checked benchmark to avoid undercutting floor.';
    }
  } else if (gl !== undefined) {
    source = 'goodlife_only';
    systemPrice = roundToKesBand(gl * 0.97, 'down');
    guidanceNote = 'Positioned 3% below single checked benchmark, rounded down.';
  } else if (pp !== undefined) {
    source = 'pharmaplus_only';
    systemPrice = roundToKesBand(pp, 'down');
    guidanceNote = 'Matched checked benchmark ceiling, rounded down.';
  } else if (regPrice !== undefined) {
    source = 'estimated_band';
    bandUplift = getMarketUpliftForBand(regPrice);
    const estimated = regPrice * bandUplift * 0.97;
    const minMarginFloor = regCost !== undefined ? regCost / 0.8 : 0;
    systemPrice = roundToKesBand(Math.max(estimated, minMarginFloor), 'nearest');
    guidanceNote =
      'Estimated via band uplift less 3% (20% min register-cost floor); modelled cost caveat applies.';
  } else {
    systemPrice = roundToKesBand(systemPrice, 'nearest');
  }

  const inStoreListPrice = computeInStoreListPrice(systemPrice);

  let indicativeMarginPct: number | undefined;
  let marginRisk = false;
  if (regCost !== undefined && systemPrice > 0) {
    indicativeMarginPct = Number(
      (((systemPrice - regCost) / systemPrice) * 100).toFixed(1),
    );
    marginRisk = indicativeMarginPct < 20;
  }

  return {
    registerPrice: regPrice,
    registerCost: regCost,
    goodlifePrice: gl,
    pharmaplusPrice: pp,
    systemPrice,
    inStoreListPrice,
    bandUplift,
    indicativeMarginPct,
    marginRisk,
    source,
    guidanceNote,
  };
}

// Loyalty Program Math (KES: 1 point per KES 10 spent; 1 point = KES 1.00 off)
export function computeLoyaltyTier(points: number): LoyaltyTier {
  if (points >= 5000) return 'Platinum';
  if (points >= 2500) return 'Gold';
  if (points >= 1000) return 'Silver';
  return 'Bronze';
}

export function getTierMultiplier(tier: LoyaltyTier): number {
  switch (tier) {
    case 'Platinum':
      return 2.0;
    case 'Gold':
      return 1.5;
    case 'Silver':
      return 1.25;
    default:
      return 1.0;
  }
}

export function calculateOrderPointsEarned(
  totalKes: number,
  tier: LoyaltyTier,
): number {
  const multiplier = getTierMultiplier(tier);
  return Math.max(0, Math.round((totalKes / 10) * multiplier));
}

export function getTierThresholdInfo(points: number): {
  currentTier: LoyaltyTier;
  nextTier: LoyaltyTier | null;
  nextTarget: number;
  progressPct: number;
} {
  if (points >= 5000) {
    return {
      currentTier: 'Platinum',
      nextTier: null,
      nextTarget: 5000,
      progressPct: 100,
    };
  }
  if (points >= 2500) {
    return {
      currentTier: 'Gold',
      nextTier: 'Platinum',
      nextTarget: 5000,
      progressPct: Math.round(((points - 2500) / 2500) * 100),
    };
  }
  if (points >= 1000) {
    return {
      currentTier: 'Silver',
      nextTier: 'Gold',
      nextTarget: 2500,
      progressPct: Math.round(((points - 1000) / 1500) * 100),
    };
  }
  return {
    currentTier: 'Bronze',
    nextTier: 'Silver',
    nextTarget: 1000,
    progressPct: Math.round((points / 1000) * 100),
  };
}

export function sanitizeText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}
