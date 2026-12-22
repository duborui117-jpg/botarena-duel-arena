// Deterministic Mulberry32 PRNG, FNV-1a 32-bit hashing, canonical JSON serialization,
// and deterministic 30-order delivery sequence generation (100% seeded PRNG).

import { DUEL_RULES, normalizeSeed } from './config-palette-rules.js';

/**
 * Deterministic 32-bit FNV-1a string hash returning an unsigned 32-bit integer.
 */
export function hashStringFnv1a32(input) {
  const str = String(input);
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Format an unsigned 32-bit hash as an uppercase 8-character hex string.
 */
export function formatHashHex(uint32) {
  return (uint32 >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

/**
 * Deterministic Mulberry32 seeded PRNG stream.
 */
export function createSeededRng(seedInput) {
  let state = typeof seedInput === 'number'
    ? (seedInput >>> 0)
    : hashStringFnv1a32(String(seedInput));

  if (state === 0) state = 0x9e3779b9;

  function nextUint32() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  }

  function nextFloat() {
    return nextUint32() / 4294967296;
  }

  function nextInt(exclusiveMax) {
    if (exclusiveMax <= 0) return 0;
    return Math.floor(nextFloat() * exclusiveMax);
  }

  function nextRange(minInclusive, maxInclusive) {
    if (maxInclusive <= minInclusive) return minInclusive;
    return minInclusive + nextInt(maxInclusive - minInclusive + 1);
  }

  function fork(label) {
    const derived = hashStringFnv1a32(`${state}:${String(label)}`);
    return createSeededRng(derived);
  }

  return Object.freeze({
    nextUint32,
    nextFloat,
    nextInt,
    nextRange,
    fork,
  });
}

/**
 * Deterministically generate the 30 delivery orders for a given duel seed.
 * Each order has orderIndex (0..29), orderSize (1..5), cost (3*size), and priceCeiling (8..28).
 */
export function generateDeliveryOrders(seed) {
  const cleanSeed = normalizeSeed(seed);
  const rng = createSeededRng(`botarena:orders:v1:${cleanSeed}`);
  const orders = [];

  for (let i = 0; i < DUEL_RULES.ordersPerPlaying; i++) {
    const orderSize = rng.nextRange(DUEL_RULES.minOrderSize, DUEL_RULES.maxOrderSize);
    const priceCeiling = rng.nextRange(DUEL_RULES.minPriceCeiling, DUEL_RULES.maxPriceCeiling);
    const cost = orderSize * DUEL_RULES.costPerUnit;
    const minValidBid = cost + 1;
    const feasible = priceCeiling >= minValidBid;
    orders.push(Object.freeze({
      orderIndex: i,
      orderNumber: i + 1,
      orderSize,
      cost,
      priceCeiling,
      minValidBid,
      maxPossibleProfit: feasible ? priceCeiling - cost : 0,
      feasible,
    }));
  }

  return orders;
}

/**
 * Derive an isolated deterministic RNG stream for a specific bot within a playing.
 */
export function createBotPlayingRng(seed, playingNumber, seat, botId) {
  const cleanSeed = normalizeSeed(seed);
  return createSeededRng(`botarena:bot-rng:v1:${cleanSeed}:p${playingNumber}:seat${seat}:${botId}`);
}

/**
 * Produce stable canonical JSON with sorted object keys so identical duel logs
 * always yield byte-identical text and identical hashes.
 */
export function canonicalJsonStringify(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return '[' + value.map((item) => canonicalJsonStringify(item)).join(',') + ']';
  }
  const keys = Object.keys(value).sort();
  const pairs = [];
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    if (value[key] === undefined) continue;
    pairs.push(JSON.stringify(key) + ':' + canonicalJsonStringify(value[key]));
  }
  return '{' + pairs.join(',') + '}';
}

/**
 * Compute the short 8-hex-char deterministic hash of a canonical duel log payload.
 */
export function computeDuelLogHash(canonicalPayload) {
  const text = canonicalJsonStringify(canonicalPayload);
  return formatHashHex(hashStringFnv1a32(text));
}
