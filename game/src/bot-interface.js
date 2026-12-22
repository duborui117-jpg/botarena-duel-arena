// Public BotArena bot interface specification, validation, visible-state builder,
// safe execution wrapper, and deterministic bot registry.

import { DUEL_RULES } from './config-palette-rules.js';

export const BOT_INTERFACE_SPEC = Object.freeze({
  signature: 'function bot(state) -> integer | null',
  returnMeaning: 'Return integer bid (cost < bid <= ceiling) or null to pass.',
  stateFields: Object.freeze([
    { name: 'orderIndex', type: '0..29', desc: 'Zero-based index in current playing' },
    { name: 'ordersLeft', type: '30..1', desc: 'Orders remaining including current' },
    { name: 'orderSize', type: '1..5', desc: 'Capacity units required for order' },
    { name: 'priceCeiling', type: '8..28', desc: 'Maximum accepted integer bid' },
    { name: 'myCapacity', type: '0..24', desc: 'Your remaining capacity units' },
    { name: 'oppCapacity', type: '0..24', desc: 'Opponent remaining capacity units' },
    { name: 'myScore', type: 'int', desc: 'Your score in current playing' },
    { name: 'oppScore', type: 'int', desc: 'Opponent score in current playing' },
    { name: 'seat', type: '"A"|"B"', desc: 'Seat A wins equal valid bids' },
    { name: 'rng', type: 'PRNG', desc: 'Seeded RNG: nextFloat/nextInt/nextRange' },
  ]),
  validityFormula:
    'Number.isInteger(bid) && bid > 3 * orderSize && bid <= priceCeiling && myCapacity >= orderSize',
});

const botRegistry = new Map();
const botOrder = [];

/**
 * Validate a bot definition object or bare bot function.
 */
export function validateBotDefinition(botDef) {
  if (!botDef || typeof botDef !== 'object') {
    throw new Error('Bot definition must be an object.');
  }
  if (typeof botDef.id !== 'string' || botDef.id.trim().length === 0) {
    throw new Error('Bot definition requires a non-empty string id.');
  }
  if (typeof botDef.name !== 'string' || botDef.name.trim().length === 0) {
    throw new Error(`Bot "${botDef.id}" requires a display name.`);
  }
  if (typeof botDef.decide !== 'function') {
    throw new Error(`Bot "${botDef.id}" requires a decide(state) function.`);
  }
  return true;
}

/**
 * Register a bot in the arena registry (preserving insertion order).
 */
export function registerBot(botDef) {
  validateBotDefinition(botDef);
  const frozen = Object.freeze({
    id: botDef.id,
    name: botDef.name,
    shortName: botDef.shortName || botDef.name,
    tagline: botDef.tagline || 'Deterministic sealed-bid bot.',
    mascot: botDef.mascot || 'owl',
    color: botDef.color || '#1D6A6B',
    accent: botDef.accent || '#D8ECEB',
    version: botDef.version || '1.0',
    isBuiltin: botDef.isBuiltin !== false,
    params: botDef.params ? Object.freeze({ ...botDef.params }) : null,
    decide: botDef.decide,
  });
  if (!botRegistry.has(frozen.id)) {
    botOrder.push(frozen.id);
  }
  botRegistry.set(frozen.id, frozen);
  return frozen;
}

/**
 * Look up a registered bot by id.
 */
export function getBotById(botId) {
  return botRegistry.get(botId) || null;
}

/**
 * List all registered built-in bots in display order.
 */
export function listBuiltinBots() {
  const list = [];
  for (let i = 0; i < botOrder.length; i++) {
    const bot = botRegistry.get(botOrder[i]);
    if (bot && bot.isBuiltin) list.push(bot);
  }
  return list;
}

/**
 * Build the frozen visible state object passed to a bot's decide(state) function.
 */
export function createBotVisibleState({
  orderIndex,
  orderSize,
  priceCeiling,
  myCapacity,
  oppCapacity,
  myScore,
  oppScore,
  seat,
  rng,
}) {
  return Object.freeze({
    orderIndex,
    ordersLeft: DUEL_RULES.ordersPerPlaying - orderIndex,
    orderSize,
    priceCeiling,
    myCapacity,
    oppCapacity,
    myScore,
    oppScore,
    seat,
    rng,
  });
}

/**
 * Execute a bot function safely, capturing thrown exceptions as invalid passes
 * without breaking duel execution.
 */
export function invokeBotSafely(botDef, visibleState) {
  try {
    const raw = botDef.decide(visibleState);
    if (raw === null || raw === undefined) {
      return { rawBid: null, threw: false, errorMessage: null };
    }
    return { rawBid: raw, threw: false, errorMessage: null };
  } catch (err) {
    return {
      rawBid: null,
      threw: true,
      errorMessage: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Format concise multi-line interface documentation for the Developer panel.
 */
export function formatBotInterfaceDocLines() {
  return [
    'function bot(state) -> integer | null',
    'state = {',
    '  orderIndex: 0..29,   ordersLeft: 30..1,',
    '  orderSize: 1..5,     priceCeiling: 8..28,',
    '  myCapacity: 0..24,   oppCapacity: 0..24,',
    '  myScore, oppScore,   seat: "A" | "B",',
    '  rng: { nextFloat(), nextInt(n), nextRange(a,b) }',
    '}',
    'Valid: int bid, bid > 3*orderSize, bid <= ceiling, cap >= size',
  ];
}
