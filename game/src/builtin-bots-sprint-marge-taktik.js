// Six deterministic built-in BotArena competitors (Sprint, Marge, Taktik, Zufall-fix, Sniper, Wall)
// plus the parametric Taktik version factory used for Version Comparison (v1 vs v2).

import { DUEL_RULES, PALETTE, clampNumber } from './config-palette-rules.js';
import { registerBot, listBuiltinBots } from './bot-interface.js';

/**
 * Helper to compute cost and feasible bid bounds for an order.
 */
function getOrderBounds(state) {
  const cost = state.orderSize * DUEL_RULES.costPerUnit;
  const minBid = cost + 1;
  const maxBid = state.priceCeiling;
  const spread = maxBid - cost;
  const canAfford = state.myCapacity >= state.orderSize && maxBid >= minBid;
  return { cost, minBid, maxBid, spread, canAfford };
}

/**
 * SPRINT (Hare-bot): Bids low (~35% of spread) to capture fast order volume,
 * passing bulky 4-5u lots unless margin is fat so it stays nimble.
 */
export function decideSprint(state) {
  const { cost, minBid, maxBid, spread, canAfford } = getOrderBounds(state);
  if (!canAfford) return null;

  // Harvest ceiling when opponent cannot afford this order
  if (state.oppCapacity < state.orderSize) {
    return maxBid;
  }

  // Skip bulky 4-5u lots with thin unit margin early so Sprint can win more fast lots
  if (state.orderSize >= 4 && spread / state.orderSize < 2.2 && state.ordersLeft > 6) {
    return null;
  }
  if (spread / state.orderSize < 1.1 && state.ordersLeft > 8) {
    return null;
  }

  // Fast volume undercutter: targets ~36% of available spread to win orders early
  const ratio = state.seat === 'A' ? 0.38 : 0.34;
  const bid = cost + Math.max(1, Math.round(spread * ratio));
  return clampNumber(bid, minBid, maxBid);
}

/**
 * MARGE (Ledger Fox-bot): Protects profit-per-unit by targeting ~58% of available spread.
 */
export function decideMarge(state) {
  const { cost, minBid, maxBid, spread, canAfford } = getOrderBounds(state);
  if (!canAfford) return null;

  const maxProfitPerUnit = spread / state.orderSize;
  const lateOrders = state.ordersLeft <= 6;

  // Refuse thin orders while plenty of orders remain
  if (!lateOrders && maxProfitPerUnit < 1.6 && state.myCapacity < state.ordersLeft * 2) {
    return null;
  }

  if (state.oppCapacity < state.orderSize) {
    return maxBid;
  }

  // Target healthy margin (~58% of spread), easing slightly in final 5 orders
  const ratio = lateOrders ? 0.44 : 0.58;
  const targetBid = cost + Math.round(spread * ratio);
  return clampNumber(targetBid, minBid, maxBid);
}

/**
 * Parametric Taktik factory for both the built-in Taktik bot and Version Comparison (v1 vs v2).
 */
export function createTaktikDecide(params = {}) {
  const marginFactor = params.marginFactor ?? 0.48;
  const reserveBias = params.reserveBias ?? 0.35;
  const monopolyHarvest = params.monopolyHarvest ?? true;
  const minUnitProfit = params.minUnitProfit ?? 1.25;

  return function decideTaktikParametric(state) {
    const { cost, minBid, maxBid, spread, canAfford } = getOrderBounds(state);
    if (!canAfford) return null;

    // Monopoly awareness: if opponent lacks capacity for this order, harvest the ceiling
    if (monopolyHarvest && state.oppCapacity < state.orderSize) {
      return maxBid;
    }

    const expectedDemandLeft = state.ordersLeft * 2.85;
    const scarcityRatio = clampNumber(expectedDemandLeft / Math.max(1, state.myCapacity), 0.35, 3.2);
    const maxProfitPerUnit = spread / state.orderSize;

    // Reserve capacity for better orders when capacity is scarce relative to orders left
    const dynamicThreshold = minUnitProfit * (0.65 + reserveBias * Math.min(2.2, scarcityRatio));
    if (state.ordersLeft > 5 && maxProfitPerUnit < dynamicThreshold) {
      return null;
    }

    // Blend base margin factor with capacity scarcity pressure
    const pressureShift = (scarcityRatio - 1.1) * 0.14 * reserveBias;
    const endgameDiscount = state.ordersLeft <= 6 ? -0.16 : 0;
    const scoreBehindDiscount = state.myScore + 6 < state.oppScore ? -0.08 : 0;
    const seatShift = state.seat === 'A' ? 0.03 : -0.04;

    const effectiveRatio = clampNumber(
      marginFactor + pressureShift + endgameDiscount + scoreBehindDiscount + seatShift,
      0.16,
      0.92,
    );

    const rawBid = cost + Math.round(spread * effectiveRatio);
    return clampNumber(rawBid, minBid, maxBid);
  };
}

/**
 * TAKTIK (Clockwork Owl-bot): Default adaptive bot balancing capacity scarcity & opponent tank.
 */
export const decideTaktik = createTaktikDecide({
  marginFactor: 0.48,
  reserveBias: 0.35,
  monopolyHarvest: true,
  minUnitProfit: 1.25,
});

/**
 * ZUFALL-FIX (Brass Dice-bot): Seeded pseudo-random bidder across the valid band.
 */
export function decideZufallFix(state) {
  const { minBid, maxBid, spread, canAfford } = getOrderBounds(state);
  if (!canAfford) return null;

  // Deterministic pass roll on thin spreads
  const passRoll = state.rng.nextFloat();
  if (spread <= 3 && passRoll < 0.28) return null;
  if (passRoll < 0.08) return null;

  // Triangular-ish seeded distribution across [minBid, maxBid]
  const u1 = state.rng.nextFloat();
  const u2 = state.rng.nextFloat();
  const pick = (u1 * 0.65 + u2 * 0.35);
  const bid = minBid + Math.floor(pick * (maxBid - minBid + 1));
  return clampNumber(bid, minBid, maxBid);
}

/**
 * SNIPER (Rangefinder Hawk-bot): Passes mediocre lots, then undercuts sharply on high-ratio lots.
 */
export function decideSniper(state) {
  const { cost, minBid, maxBid, spread, canAfford } = getOrderBounds(state);
  if (!canAfford) return null;

  const profitPerUnit = spread / state.orderSize;
  const endgame = state.ordersLeft <= 7;

  if (state.oppCapacity < state.orderSize && (profitPerUnit >= 1.5 || endgame)) {
    return maxBid;
  }

  // Wait for rich ceiling-to-size ratios unless near the end with spare tank
  const requiredRatio = endgame ? 1.4 : 2.9;
  if (profitPerUnit < requiredRatio) {
    return null;
  }

  // Strike cleanly in the lower-middle band to guarantee winning lucrative orders
  const strikeRatio = state.seat === 'A' ? 0.38 : 0.34;
  const bid = cost + Math.max(1, Math.floor(spread * strikeRatio));
  return clampNumber(bid, minBid, maxBid);
}

/**
 * WALL (Iron Tortoise-bot): Defensive reserve holder; only engages on fat total margins.
 */
export function decideWall(state) {
  const { cost, minBid, maxBid, spread, canAfford } = getOrderBounds(state);
  if (!canAfford) return null;

  if (state.oppCapacity < state.orderSize) {
    return maxBid;
  }

  const fatMarginThreshold = state.ordersLeft <= 5 ? 3 : 7;
  if (spread < fatMarginThreshold) {
    return null;
  }

  // Bids high to force rivals to burn capacity cheaply, winning big when rivals pass or empty out
  const targetRatio = state.ordersLeft <= 5 ? 0.52 : 0.72;
  const bid = cost + Math.round(spread * targetRatio);
  return clampNumber(bid, minBid, maxBid);
}

/**
 * Create a named parametric Taktik variant bot object for Version Comparison.
 */
export function createTaktikVariantBot(id, name, params, color, accent) {
  return Object.freeze({
    id,
    name,
    shortName: name,
    tagline: `Margin ${Math.round(params.marginFactor * 100)}% · Reserve ${Math.round(params.reserveBias * 100)}% · Harvest ${params.monopolyHarvest ? 'On' : 'Off'}`,
    mascot: 'owl',
    color: color || PALETTE.slate,
    accent: accent || PALETTE.slateLight,
    version: id,
    isBuiltin: false,
    params: Object.freeze({ ...params }),
    decide: createTaktikDecide(params),
  });
}

/**
 * Register all 6 built-in deterministic bots and return the ordered list.
 */
export function registerBuiltinBots() {
  registerBot({
    id: 'marge',
    name: 'Marge',
    shortName: 'Marge',
    tagline: 'Targets ~58% spread to guard profit per unit.',
    mascot: 'fox',
    color: PALETTE.teal,
    accent: PALETTE.tealLight,
    decide: decideMarge,
  });

  registerBot({
    id: 'sprint',
    name: 'Sprint',
    shortName: 'Sprint',
    tagline: 'Bids low near cost to capture volume fast.',
    mascot: 'hare',
    color: PALETTE.copper,
    accent: PALETTE.copperLight,
    decide: decideSprint,
  });

  registerBot({
    id: 'taktik',
    name: 'Taktik',
    shortName: 'Taktik',
    tagline: 'Adapts margin to capacity, orders left & rival tank.',
    mascot: 'owl',
    color: PALETTE.slate,
    accent: PALETTE.slateLight,
    decide: decideTaktik,
  });

  registerBot({
    id: 'zufall-fix',
    name: 'Zufall-fix',
    shortName: 'Zufall',
    tagline: 'Seeded pseudo-random bids in the valid band.',
    mascot: 'dice',
    color: PALETTE.brass,
    accent: PALETTE.brassLight,
    decide: decideZufallFix,
  });

  registerBot({
    id: 'sniper',
    name: 'Sniper',
    shortName: 'Sniper',
    tagline: 'Waits for rich ceiling/size ratios, then undercuts.',
    mascot: 'hawk',
    color: PALETTE.plum,
    accent: PALETTE.plumLight,
    decide: decideSniper,
  });

  registerBot({
    id: 'wall',
    name: 'Wall',
    shortName: 'Wall',
    tagline: 'Defensive reserve holder; bids only on fat margins.',
    mascot: 'tortoise',
    color: PALETTE.olive,
    accent: PALETTE.oliveLight,
    decide: decideWall,
  });

  return listBuiltinBots();
}
