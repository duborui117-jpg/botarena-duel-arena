// Canonical duel log JSON export, import, schema validation, and deterministic
// hash re-verification against the live sealed-bid engine.

import { DUEL_RULES, PALETTE, normalizeSeed } from './config-palette-rules.js';
import { computeDuelLogHash } from './seeded-prng-hash.js';
import { getBotById } from './bot-interface.js';
import {
  runSealedBidDuel,
  formatOrderDecisionLine,
  validateSealedBid,
} from './duel-engine-sealed-bid.js';

/**
 * Export a completed duel as formatted canonical JSON including its verified logHash.
 */
export function exportDuelLogJson(duel, pretty = true) {
  if (!duel || !duel.canonicalPayload) {
    throw new Error('Cannot export duel log: invalid duel object.');
  }
  const envelope = {
    schemaVersion: duel.canonicalPayload.schemaVersion,
    logHash: duel.logHash,
    seed: duel.canonicalPayload.seed,
    rules: duel.canonicalPayload.rules,
    bots: duel.canonicalPayload.bots,
    totals: duel.canonicalPayload.totals,
    playings: duel.canonicalPayload.playings,
  };
  return pretty ? JSON.stringify(envelope, null, 2) : JSON.stringify(envelope);
}

/**
 * Validate parsed duel JSON structure and rule invariants.
 */
export function validateDuelLogSchema(parsed) {
  const errors = [];
  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, errors: ['Root JSON value must be an object.'] };
  }
  if (parsed.schemaVersion !== DUEL_RULES.schemaVersion) {
    errors.push(`Unsupported schemaVersion "${String(parsed.schemaVersion)}".`);
  }
  if (!Number.isInteger(parsed.seed) || parsed.seed <= 0) {
    errors.push('Seed must be a positive integer.');
  }
  if (!parsed.bots || !parsed.bots.bot1 || !parsed.bots.bot2) {
    errors.push('Missing bots.bot1 or bots.bot2 descriptors.');
  }
  if (!Array.isArray(parsed.playings) || parsed.playings.length !== 2) {
    errors.push('Expected exactly 2 playings in playings[].');
  } else {
    for (let p = 0; p < 2; p++) {
      const pl = parsed.playings[p];
      if (!pl || !Array.isArray(pl.orders) || pl.orders.length !== DUEL_RULES.ordersPerPlaying) {
        errors.push(`Playing ${p + 1} must contain exactly ${DUEL_RULES.ordersPerPlaying} orders.`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Reconstruct a synthetic bot descriptor when an imported JSON references a custom/external bot id.
 */
function resolveOrCreateImportedBot(botMeta, fallbackColor, fallbackAccent) {
  const known = getBotById(botMeta.id);
  if (known) return known;
  return Object.freeze({
    id: String(botMeta.id || 'imported-bot'),
    name: String(botMeta.name || botMeta.id || 'Imported Bot'),
    shortName: String(botMeta.name || botMeta.id || 'Imported'),
    tagline: 'Imported from external duel log JSON.',
    mascot: 'owl',
    color: fallbackColor,
    accent: fallbackAccent,
    version: 'imported',
    isBuiltin: false,
    decide: () => null,
  });
}

/**
 * Rehydrate a full playable/replayable duel object directly from validated JSON orders.
 */
function hydrateDuelFromParsedLog(parsed, computedHash) {
  const bot1 = resolveOrCreateImportedBot(parsed.bots.bot1, PALETTE.teal, PALETTE.tealLight);
  const bot2 = resolveOrCreateImportedBot(parsed.bots.bot2, PALETTE.copper, PALETTE.copperLight);

  const hydratedPlayings = parsed.playings.map((pl, idx) => {
    const playingNumber = idx + 1;
    const seatABot = pl.seatABotId === bot1.id ? bot1 : bot2;
    const seatBBot = pl.seatBBotId === bot2.id ? bot2 : bot1;
    let capA = DUEL_RULES.startingCapacity;
    let capB = DUEL_RULES.startingCapacity;
    let scoreA = 0;
    let scoreB = 0;
    let winsA = 0;
    let winsB = 0;
    let unsold = 0;
    let tiesBrokenBySeatA = 0;
    let invalidBidsCount = 0;

    const orders = pl.orders.map((o, ordIdx) => {
      const orderSize = o.s;
      const priceCeiling = o.c;
      const cost = orderSize * DUEL_RULES.costPerUnit;
      const feasible = priceCeiling > cost;
      const bidA = validateSealedBid(o.a, orderSize, priceCeiling, capA, o.as === 'error');
      const bidB = validateSealedBid(o.b, orderSize, priceCeiling, capB, o.bs === 'error');
      const winnerSeat = o.w || null;
      const profit = Number(o.p) || 0;
      const outcomeType = o.t || 'no_valid_bid';

      const capABefore = capA;
      const capBBefore = capB;
      const scoreABefore = scoreA;
      const scoreBBefore = scoreB;

      let winnerBotId = null;
      let winnerBotName = null;
      let winningBid = null;

      if (winnerSeat === 'A') {
        winnerBotId = seatABot.id;
        winnerBotName = seatABot.name;
        winningBid = bidA.submitted;
        capA -= orderSize;
        scoreA += profit;
        winsA++;
      } else if (winnerSeat === 'B') {
        winnerBotId = seatBBot.id;
        winnerBotName = seatBBot.name;
        winningBid = bidB.submitted;
        capB -= orderSize;
        scoreB += profit;
        winsB++;
      } else {
        unsold++;
      }

      if (outcomeType === 'tie_seat_a') tiesBrokenBySeatA++;
      if (bidA.status === 'invalid' || bidA.status === 'error') invalidBidsCount++;
      if (bidB.status === 'invalid' || bidB.status === 'error') invalidBidsCount++;

      const rec = {
        globalIndex: idx * DUEL_RULES.ordersPerPlaying + ordIdx,
        playingNumber,
        orderIndex: ordIdx,
        orderNumber: ordIdx + 1,
        orderSize,
        cost,
        priceCeiling,
        feasible,
        seatABotId: seatABot.id,
        seatABotName: seatABot.name,
        seatBBotId: seatBBot.id,
        seatBBotName: seatBBot.name,
        capABefore,
        capBBefore,
        capAAfter: capA,
        capBAfter: capB,
        scoreABefore,
        scoreBBefore,
        scoreAAfter: scoreA,
        scoreBAfter: scoreB,
        bidA,
        bidB,
        winnerSeat,
        winnerBotId,
        winnerBotName,
        winningBid,
        profit,
        outcomeType,
        decisionLine: '',
      };
      rec.decisionLine = formatOrderDecisionLine(rec);
      return rec;
    });

    return {
      playingNumber,
      seatABotId: seatABot.id,
      seatABotName: seatABot.name,
      seatBBotId: seatBBot.id,
      seatBBotName: seatBBot.name,
      scoreA,
      scoreB,
      remainingCapA: capA,
      remainingCapB: capB,
      usedCapA: DUEL_RULES.startingCapacity - capA,
      usedCapB: DUEL_RULES.startingCapacity - capB,
      winsA,
      winsB,
      unsold,
      tiesBrokenBySeatA,
      invalidBidsCount,
      orders,
    };
  });

  const playing1 = hydratedPlayings[0];
  const playing2 = hydratedPlayings[1];
  const bot1Total = playing1.scoreA + playing2.scoreB;
  const bot2Total = playing1.scoreB + playing2.scoreA;

  let winnerSide = 'draw';
  let winnerBotId = null;
  let winnerBotName = 'Draw';
  if (bot1Total > bot2Total) {
    winnerSide = 'bot1';
    winnerBotId = bot1.id;
    winnerBotName = bot1.name;
  } else if (bot2Total > bot1Total) {
    winnerSide = 'bot2';
    winnerBotId = bot2.id;
    winnerBotName = bot2.name;
  }

  const canonicalPayload = {
    schemaVersion: parsed.schemaVersion,
    seed: parsed.seed,
    rules: parsed.rules,
    bots: parsed.bots,
    totals: parsed.totals,
    playings: parsed.playings,
  };

  return {
    seed: normalizeSeed(parsed.seed),
    bot1,
    bot2,
    ordersTemplate: playing1.orders.map((o) => ({
      orderIndex: o.orderIndex,
      orderNumber: o.orderNumber,
      orderSize: o.orderSize,
      cost: o.cost,
      priceCeiling: o.priceCeiling,
      minValidBid: o.cost + 1,
      maxPossibleProfit: o.feasible ? o.priceCeiling - o.cost : 0,
      feasible: o.feasible,
    })),
    playing1,
    playing2,
    allOrders: [...playing1.orders, ...playing2.orders],
    bot1Total,
    bot2Total,
    scoreDiff: bot1Total - bot2Total,
    winnerSide,
    winnerBotId,
    winnerBotName,
    totalWinsBot1: playing1.winsA + playing2.winsB,
    totalWinsBot2: playing1.winsB + playing2.winsA,
    totalUnsold: playing1.unsold + playing2.unsold,
    totalTieBreaks: playing1.tiesBrokenBySeatA + playing2.tiesBrokenBySeatA,
    totalCapacityUsedBot1: playing1.usedCapA + playing2.usedCapB,
    totalCapacityUsedBot2: playing1.usedCapB + playing2.usedCapA,
    logHash: computedHash,
    canonicalPayload,
    importedFromJson: true,
  };
}

/**
 * Import and validate a duel log JSON string. Verifies canonical hash and, if both
 * bots are registered built-ins, also checks deterministic replay reproducibility.
 */
export function importDuelLogJson(jsonText) {
  let parsed;
  try {
    parsed = JSON.parse(String(jsonText || ''));
  } catch (err) {
    return {
      ok: false,
      error: `JSON syntax error: ${err instanceof Error ? err.message : String(err)}`,
      duel: null,
      hashMatches: false,
      engineVerified: false,
    };
  }

  const validation = validateDuelLogSchema(parsed);
  if (!validation.valid) {
    return {
      ok: false,
      error: validation.errors.join(' '),
      duel: null,
      hashMatches: false,
      engineVerified: false,
    };
  }

  const canonicalPayload = {
    schemaVersion: parsed.schemaVersion,
    seed: parsed.seed,
    rules: parsed.rules,
    bots: parsed.bots,
    totals: parsed.totals,
    playings: parsed.playings,
  };

  const computedHash = computeDuelLogHash(canonicalPayload);
  const hashMatches = !parsed.logHash || parsed.logHash === computedHash;
  const duel = hydrateDuelFromParsedLog(parsed, computedHash);

  let engineVerified = false;
  const b1 = getBotById(parsed.bots.bot1.id);
  const b2 = getBotById(parsed.bots.bot2.id);
  if (b1 && b2) {
    const rerun = runSealedBidDuel(b1, b2, parsed.seed);
    engineVerified = rerun.logHash === computedHash;
  }

  return {
    ok: true,
    error: null,
    duel,
    computedHash,
    declaredHash: parsed.logHash || computedHash,
    hashMatches,
    engineVerified,
  };
}

/**
 * Re-run a duel from its seed & built-in bots to verify byte-for-byte determinism.
 */
export function verifyDuelLogDeterminism(duel) {
  if (!duel) return { verified: false, message: 'No active duel.' };
  const b1 = getBotById(duel.bot1.id) || duel.bot1;
  const b2 = getBotById(duel.bot2.id) || duel.bot2;
  const rerun = runSealedBidDuel(b1, b2, duel.seed);
  const verified = rerun.logHash === duel.logHash;
  return {
    verified,
    expectedHash: duel.logHash,
    actualHash: rerun.logHash,
    message: verified
      ? `Determinism verified: seed ${duel.seed} -> #${rerun.logHash} (exact match)`
      : `Hash mismatch: expected #${duel.logHash}, got #${rerun.logHash}`,
  };
}

/**
 * Format a compact, readable multi-line JSON snippet of the duel log for the Developer panel.
 */
export function formatDuelLogSnippet(duel, focusOrderIndex = 0) {
  if (!duel) return ['// No duel loaded'];
  const fullJson = exportDuelLogJson(duel, true);
  const byteSize = fullJson.length;
  const pl1 = duel.canonicalPayload.playings[0];
  const idx = Math.max(0, Math.min(pl1.orders.length - 1, focusOrderIndex % 30));
  const o0 = pl1.orders[idx];
  const o1 = pl1.orders[Math.min(pl1.orders.length - 1, idx + 1)];

  return [
    '{',
    `  "schemaVersion": "${duel.canonicalPayload.schemaVersion}",`,
    `  "seed": ${duel.seed},`,
    `  "logHash": "${duel.logHash}",`,
    `  "bots": { "bot1": "${duel.bot1.id}", "bot2": "${duel.bot2.id}" },`,
    `  "totals": { "${duel.bot1.id}": ${duel.bot1Total}, "${duel.bot2.id}": ${duel.bot2Total}, "winner": "${duel.winnerSide}" },`,
    '  "playings": [',
    `    { "playingNumber": 1, "seatA": "${pl1.seatABotId}", "seatB": "${pl1.seatBBotId}",`,
    `      "scoreA": ${pl1.scoreA}, "scoreB": ${pl1.scoreB}, "orders": [`,
    `        ${JSON.stringify(o0)},`,
    `        ${JSON.stringify(o1)},`,
    `        // ... ${DUEL_RULES.totalOrdersPerDuel} orders total (${byteSize.toLocaleString('en-US')} bytes)`,
    '    ] }',
    '  ]',
    '}',
  ];
}

/**
 * Trigger a browser download of the canonical duel log JSON file.
 */
export function triggerDuelLogDownload(duel) {
  const jsonText = exportDuelLogJson(duel, true);
  const filename = `botarena-${duel.bot1.id}-vs-${duel.bot2.id}-seed-${duel.seed}-${duel.logHash}.json`;
  try {
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { ok: true, filename, bytes: jsonText.length };
  } catch (err) {
    return {
      ok: false,
      filename,
      bytes: jsonText.length,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
