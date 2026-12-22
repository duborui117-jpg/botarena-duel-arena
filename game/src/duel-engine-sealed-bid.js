// Exact sealed-bid duel engine for BotArena.
// Rules: 30 orders (size 1-5, ceiling 8-28), cost 3/unit, 24 capacity per playing,
// valid iff int && bid > 3*size && bid <= ceiling && cap >= size, lowest valid bid wins,
// Seat A wins ties, no valid bid => nobody wins, played twice with seats swapped.

import { DUEL_RULES, normalizeSeed } from './config-palette-rules.js';
import {
  generateDeliveryOrders,
  createBotPlayingRng,
  computeDuelLogHash,
} from './seeded-prng-hash.js';
import { createBotVisibleState, invokeBotSafely } from './bot-interface.js';

/**
 * Validate a single submitted bid against the exact sealed-bid rules.
 */
export function validateSealedBid(rawBid, orderSize, priceCeiling, remainingCapacity, threw = false) {
  const cost = orderSize * DUEL_RULES.costPerUnit;

  if (threw) {
    return {
      submitted: null,
      valid: false,
      status: 'error',
      reasonCode: 'bot_error',
      reasonText: 'Bot threw error',
    };
  }

  if (rawBid === null || rawBid === undefined) {
    return {
      submitted: null,
      valid: false,
      status: 'pass',
      reasonCode: 'pass',
      reasonText: 'Passed',
    };
  }

  if (typeof rawBid !== 'number' || !Number.isFinite(rawBid) || !Number.isInteger(rawBid)) {
    return {
      submitted: rawBid,
      valid: false,
      status: 'invalid',
      reasonCode: 'non_integer',
      reasonText: `Non-integer bid (${String(rawBid)})`,
    };
  }

  if (remainingCapacity < orderSize) {
    return {
      submitted: rawBid,
      valid: false,
      status: 'invalid',
      reasonCode: 'insufficient_capacity',
      reasonText: `Insufficient capacity (${remainingCapacity} < ${orderSize}u)`,
    };
  }

  if (rawBid <= cost) {
    return {
      submitted: rawBid,
      valid: false,
      status: 'invalid',
      reasonCode: 'not_above_cost',
      reasonText: `Bid ${rawBid} <= cost ${cost}`,
    };
  }

  if (rawBid > priceCeiling) {
    return {
      submitted: rawBid,
      valid: false,
      status: 'invalid',
      reasonCode: 'above_ceiling',
      reasonText: `Bid ${rawBid} > ceiling ${priceCeiling}`,
    };
  }

  return {
    submitted: rawBid,
    valid: true,
    status: 'valid',
    reasonCode: 'valid',
    reasonText: `Valid (${cost} < ${rawBid} <= ${priceCeiling})`,
  };
}

/**
 * Format a clear, compact human-readable decision line for an evaluated order.
 */
export function formatOrderDecisionLine(record) {
  const nameA = record.seatABotName;
  const nameB = record.seatBBotName;
  const bidA = record.bidA;
  const bidB = record.bidB;

  const fmtSide = (name, bid) => {
    if (bid.status === 'pass') return `${name} passed`;
    if (bid.status === 'invalid' || bid.status === 'error') {
      return `${name} invalid (${bid.submitted ?? 'err'})`;
    }
    return `${name} bid ${bid.submitted}`;
  };

  if (record.outcomeType === 'no_valid_bid') {
    if (!record.feasible) {
      return `Unprofitable lot (ceiling ${record.priceCeiling} <= cost ${record.cost}) -> no valid bid, order unsold`;
    }
    return `${fmtSide(nameA, bidA)} · ${fmtSide(nameB, bidB)} -> no valid bid, order unsold`;
  }

  if (record.outcomeType === 'tie_seat_a') {
    return `Tie at ${record.winningBid} (${nameA} = ${nameB}) -> Seat A (${nameA}) wins ties, +${record.profit} profit (${record.winningBid}-${record.cost} cost)`;
  }

  if (record.outcomeType === 'only_valid_a') {
    return `${fmtSide(nameA, bidA)} vs ${fmtSide(nameB, bidB)} -> ${nameA} wins (sole valid), +${record.profit} profit (${record.winningBid}-${record.cost} cost)`;
  }

  if (record.outcomeType === 'only_valid_b') {
    return `${fmtSide(nameB, bidB)} vs ${fmtSide(nameA, bidA)} -> ${nameB} wins (sole valid), +${record.profit} profit (${record.winningBid}-${record.cost} cost)`;
  }

  if (record.winnerSeat === 'A') {
    return `${nameA} bid ${bidA.submitted} < ${nameB} ${bidB.submitted} -> ${nameA} wins, +${record.profit} profit (${record.winningBid}-${record.cost} cost)`;
  }

  return `${nameB} bid ${bidB.submitted} < ${nameA} ${bidA.submitted} -> ${nameB} wins, +${record.profit} profit (${record.winningBid}-${record.cost} cost)`;
}

/**
 * Evaluate a single order with both bots' bids and return the immutable order record
 * plus updated capacities and scores.
 */
export function evaluateSealedBidOrder({
  playingNumber,
  globalIndex,
  order,
  seatABot,
  seatBBot,
  capA,
  capB,
  scoreA,
  scoreB,
  rngA,
  rngB,
}) {
  const stateA = createBotVisibleState({
    orderIndex: order.orderIndex,
    orderSize: order.orderSize,
    priceCeiling: order.priceCeiling,
    myCapacity: capA,
    oppCapacity: capB,
    myScore: scoreA,
    oppScore: scoreB,
    seat: 'A',
    rng: rngA,
  });

  const stateB = createBotVisibleState({
    orderIndex: order.orderIndex,
    orderSize: order.orderSize,
    priceCeiling: order.priceCeiling,
    myCapacity: capB,
    oppCapacity: capA,
    myScore: scoreB,
    oppScore: scoreA,
    seat: 'B',
    rng: rngB,
  });

  const callA = invokeBotSafely(seatABot, stateA);
  const callB = invokeBotSafely(seatBBot, stateB);

  const bidA = validateSealedBid(
    callA.rawBid,
    order.orderSize,
    order.priceCeiling,
    capA,
    callA.threw,
  );
  const bidB = validateSealedBid(
    callB.rawBid,
    order.orderSize,
    order.priceCeiling,
    capB,
    callB.threw,
  );

  let winnerSeat = null;
  let winnerBotId = null;
  let winnerBotName = null;
  let winningBid = null;
  let profit = 0;
  let outcomeType = 'no_valid_bid';

  let capAAfter = capA;
  let capBAfter = capB;
  let scoreAAfter = scoreA;
  let scoreBAfter = scoreB;

  if (bidA.valid && bidB.valid) {
    if (bidA.submitted < bidB.submitted) {
      winnerSeat = 'A';
      winningBid = bidA.submitted;
      outcomeType = 'lower_bid_a';
    } else if (bidB.submitted < bidA.submitted) {
      winnerSeat = 'B';
      winningBid = bidB.submitted;
      outcomeType = 'lower_bid_b';
    } else {
      // Equal valid bids: fixed seat priority (Seat A wins ties)
      winnerSeat = DUEL_RULES.tiePrioritySeat;
      winningBid = bidA.submitted;
      outcomeType = 'tie_seat_a';
    }
  } else if (bidA.valid) {
    winnerSeat = 'A';
    winningBid = bidA.submitted;
    outcomeType = 'only_valid_a';
  } else if (bidB.valid) {
    winnerSeat = 'B';
    winningBid = bidB.submitted;
    outcomeType = 'only_valid_b';
  }

  if (winnerSeat === 'A') {
    winnerBotId = seatABot.id;
    winnerBotName = seatABot.name;
    profit = winningBid - order.cost;
    capAAfter = capA - order.orderSize;
    scoreAAfter = scoreA + profit;
  } else if (winnerSeat === 'B') {
    winnerBotId = seatBBot.id;
    winnerBotName = seatBBot.name;
    profit = winningBid - order.cost;
    capBAfter = capB - order.orderSize;
    scoreBAfter = scoreB + profit;
  }

  const record = {
    globalIndex,
    playingNumber,
    orderIndex: order.orderIndex,
    orderNumber: order.orderNumber,
    orderSize: order.orderSize,
    cost: order.cost,
    priceCeiling: order.priceCeiling,
    feasible: order.feasible,
    seatABotId: seatABot.id,
    seatABotName: seatABot.name,
    seatBBotId: seatBBot.id,
    seatBBotName: seatBBot.name,
    capABefore: capA,
    capBBefore: capB,
    capAAfter,
    capBAfter,
    scoreABefore: scoreA,
    scoreBBefore: scoreB,
    scoreAAfter,
    scoreBAfter,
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

  record.decisionLine = formatOrderDecisionLine(record);

  return {
    record,
    capA: capAAfter,
    capB: capBAfter,
    scoreA: scoreAAfter,
    scoreB: scoreBAfter,
  };
}

/**
 * Run a single 30-order playing with fresh 24 capacity for both seats.
 */
export function runSinglePlaying({ seed, playingNumber, orders, seatABot, seatBBot, globalOffset }) {
  let capA = DUEL_RULES.startingCapacity;
  let capB = DUEL_RULES.startingCapacity;
  let scoreA = 0;
  let scoreB = 0;

  const rngA = createBotPlayingRng(seed, playingNumber, 'A', seatABot.id);
  const rngB = createBotPlayingRng(seed, playingNumber, 'B', seatBBot.id);

  const records = [];
  let winsA = 0;
  let winsB = 0;
  let unsold = 0;
  let tiesBrokenBySeatA = 0;
  let invalidBidsCount = 0;

  for (let i = 0; i < orders.length; i++) {
    const step = evaluateSealedBidOrder({
      playingNumber,
      globalIndex: globalOffset + i,
      order: orders[i],
      seatABot,
      seatBBot,
      capA,
      capB,
      scoreA,
      scoreB,
      rngA,
      rngB,
    });

    capA = step.capA;
    capB = step.capB;
    scoreA = step.scoreA;
    scoreB = step.scoreB;
    records.push(step.record);

    if (step.record.winnerSeat === 'A') winsA++;
    else if (step.record.winnerSeat === 'B') winsB++;
    else unsold++;

    if (step.record.outcomeType === 'tie_seat_a') tiesBrokenBySeatA++;
    if (step.record.bidA.status === 'invalid' || step.record.bidA.status === 'error') invalidBidsCount++;
    if (step.record.bidB.status === 'invalid' || step.record.bidB.status === 'error') invalidBidsCount++;
  }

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
    orders: records,
  };
}

/**
 * Build the compact canonical payload used for hashing and JSON export.
 */
export function buildCanonicalDuelPayload(duelCore) {
  return {
    schemaVersion: DUEL_RULES.schemaVersion,
    seed: duelCore.seed,
    rules: {
      ordersPerPlaying: DUEL_RULES.ordersPerPlaying,
      startingCapacity: DUEL_RULES.startingCapacity,
      costPerUnit: DUEL_RULES.costPerUnit,
      minOrderSize: DUEL_RULES.minOrderSize,
      maxOrderSize: DUEL_RULES.maxOrderSize,
      minPriceCeiling: DUEL_RULES.minPriceCeiling,
      maxPriceCeiling: DUEL_RULES.maxPriceCeiling,
      tiePrioritySeat: DUEL_RULES.tiePrioritySeat,
      swappedSeatsSecondPlaying: true,
    },
    bots: {
      bot1: { id: duelCore.bot1.id, name: duelCore.bot1.name },
      bot2: { id: duelCore.bot2.id, name: duelCore.bot2.name },
    },
    totals: {
      bot1Total: duelCore.bot1Total,
      bot2Total: duelCore.bot2Total,
      bot1Playing1: duelCore.playing1.scoreA,
      bot1Playing2: duelCore.playing2.scoreB,
      bot2Playing1: duelCore.playing1.scoreB,
      bot2Playing2: duelCore.playing2.scoreA,
      winnerSide: duelCore.winnerSide,
      winnerBotId: duelCore.winnerBotId,
    },
    playings: [duelCore.playing1, duelCore.playing2].map((pl) => ({
      playingNumber: pl.playingNumber,
      seatABotId: pl.seatABotId,
      seatBBotId: pl.seatBBotId,
      scoreA: pl.scoreA,
      scoreB: pl.scoreB,
      orders: pl.orders.map((o) => ({
        i: o.orderIndex,
        s: o.orderSize,
        c: o.priceCeiling,
        a: o.bidA.submitted,
        as: o.bidA.status,
        b: o.bidB.submitted,
        bs: o.bidB.status,
        w: o.winnerSeat,
        p: o.profit,
        t: o.outcomeType,
      })),
    })),
  };
}

/**
 * Run a complete deterministic 2-playing (60-order) sealed-bid duel with swapped seats.
 * Bot 1 starts in Seat A (Playing 1) and swaps to Seat B (Playing 2).
 */
export function runSealedBidDuel(bot1, bot2, seedInput) {
  const seed = normalizeSeed(seedInput);
  const orders = generateDeliveryOrders(seed);

  // Playing 1: Bot 1 in Seat A (tie priority), Bot 2 in Seat B
  const playing1 = runSinglePlaying({
    seed,
    playingNumber: 1,
    orders,
    seatABot: bot1,
    seatBBot: bot2,
    globalOffset: 0,
  });

  // Playing 2: Same 30 orders, seats swapped, fresh 24 capacity each
  const playing2 = runSinglePlaying({
    seed,
    playingNumber: 2,
    orders,
    seatABot: bot2,
    seatBBot: bot1,
    globalOffset: DUEL_RULES.ordersPerPlaying,
  });

  // Combined scores across both playings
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

  const allOrders = [...playing1.orders, ...playing2.orders];
  const duelCore = {
    seed,
    bot1,
    bot2,
    ordersTemplate: orders,
    playing1,
    playing2,
    allOrders,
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
  };

  const canonicalPayload = buildCanonicalDuelPayload(duelCore);
  const logHash = computeDuelLogHash(canonicalPayload);

  return {
    ...duelCore,
    logHash,
    canonicalPayload,
  };
}
