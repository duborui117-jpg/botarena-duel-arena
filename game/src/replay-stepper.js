// Deterministic replay stepper, timeline profit series builder, and detailed
// order-by-order rule explanation generator for Arena & Replay screens.

import { DUEL_RULES, clampNumber } from './config-palette-rules.js';

/**
 * Create a replay stepper state for a completed duel.
 * cursor ranges 0..59 (0..29 = Playing 1, 30..59 = Playing 2 with seats swapped).
 */
export function createReplayStepper(duel, initialCursor = 0) {
  const maxCursor = Math.max(0, duel.allOrders.length - 1);
  return {
    duel,
    cursor: clampNumber(Math.trunc(initialCursor), 0, maxCursor),
    maxCursor,
    playing: false,
    speedIndex: 1, // index into PLAYBACK_SPEEDS -> 1x
    accumulatorSec: 0,
    revealProgress: 1, // 0..1 smooth animation progress for active order
  };
}

/**
 * Advance the replay cursor by one order. Returns true if the cursor moved.
 */
export function stepReplayForward(stepper) {
  if (stepper.cursor >= stepper.maxCursor) {
    stepper.playing = false;
    stepper.revealProgress = 1;
    return false;
  }
  stepper.cursor += 1;
  stepper.accumulatorSec = 0;
  stepper.revealProgress = 0;
  return true;
}

/**
 * Move the replay cursor back by one order. Returns true if the cursor moved.
 */
export function stepReplayBackward(stepper) {
  if (stepper.cursor <= 0) {
    stepper.revealProgress = 1;
    return false;
  }
  stepper.cursor -= 1;
  stepper.accumulatorSec = 0;
  stepper.revealProgress = 1;
  return true;
}

/**
 * Jump directly to a specific global order index (0..59).
 */
export function seekReplayOrder(stepper, globalIndex, instantReveal = true) {
  const target = clampNumber(Math.trunc(globalIndex), 0, stepper.maxCursor);
  stepper.cursor = target;
  stepper.accumulatorSec = 0;
  stepper.revealProgress = instantReveal ? 1 : 0;
  return target;
}

/**
 * Return the full frame snapshot at the stepper's current cursor, including
 * running combined scores for Bot 1 and Bot 2 across both playings.
 */
export function getReplayFrame(stepper) {
  const { duel, cursor } = stepper;
  const record = duel.allOrders[cursor];
  const playing = record.playingNumber === 1 ? duel.playing1 : duel.playing2;

  // Running cumulative duel totals for Bot 1 and Bot 2 up through this order
  let bot1Combined = 0;
  let bot2Combined = 0;
  if (record.playingNumber === 1) {
    bot1Combined = record.scoreAAfter;
    bot2Combined = record.scoreBAfter;
  } else {
    bot1Combined = duel.playing1.scoreA + record.scoreBAfter;
    bot2Combined = duel.playing1.scoreB + record.scoreAAfter;
  }

  // Average profit per won order so far in current playing
  let wonCount = 0;
  let totalProfitSoFar = 0;
  for (let i = 0; i <= record.orderIndex; i++) {
    const rec = playing.orders[i];
    if (rec.winnerSeat !== null) {
      wonCount++;
      totalProfitSoFar += rec.profit;
    }
  }
  const avgProfitPerWonOrder = wonCount > 0 ? totalProfitSoFar / wonCount : 0;

  return {
    cursor,
    totalOrders: duel.allOrders.length,
    record,
    playing,
    playingNumber: record.playingNumber,
    ordersLeftInPlaying: DUEL_RULES.ordersPerPlaying - (record.orderIndex + 1),
    seatABot: record.playingNumber === 1 ? duel.bot1 : duel.bot2,
    seatBBot: record.playingNumber === 1 ? duel.bot2 : duel.bot1,
    bot1Combined,
    bot2Combined,
    avgProfitPerWonOrder,
    wonCountInPlaying: wonCount,
    isDuelComplete: cursor >= stepper.maxCursor,
  };
}

/**
 * Build the 60-point cumulative score series for Bot 1 and Bot 2 for the Replay profit chart.
 */
export function computeProfitTimeline(duel) {
  const points = [];
  let bot1Cum = 0;
  let bot2Cum = 0;

  for (let i = 0; i < duel.allOrders.length; i++) {
    const rec = duel.allOrders[i];
    if (rec.winnerBotId === duel.bot1.id) {
      bot1Cum += rec.profit;
    } else if (rec.winnerBotId === duel.bot2.id) {
      bot2Cum += rec.profit;
    }
    points.push({
      globalIndex: i,
      playingNumber: rec.playingNumber,
      orderNumber: rec.orderNumber,
      bot1Cum,
      bot2Cum,
      winnerBotId: rec.winnerBotId,
      winnerSeat: rec.winnerSeat,
      profit: rec.profit,
      outcomeType: rec.outcomeType,
    });
  }

  const maxScore = Math.max(
    10,
    ...points.map((p) => Math.max(p.bot1Cum, p.bot2Cum)),
  );

  return { points, maxScore };
}

/**
 * Produce structured rule-check explanations for Seat A, Seat B, and the resolution verdict
 * displayed on the Replay Inspector screen.
 */
export function explainOrderOutcomeDetailed(record) {
  const cost = record.cost;
  const ceil = record.priceCeiling;
  const size = record.orderSize;

  const inspectSide = (bid, capBefore, botName, seat) => {
    const hasCap = capBefore >= size;
    const isInt = typeof bid.submitted === 'number' && Number.isInteger(bid.submitted);
    const aboveCost = isInt && bid.submitted > cost;
    const withinCeil = isInt && bid.submitted <= ceil;

    return {
      seat,
      botName,
      submittedLabel: bid.submitted === null ? 'PASS' : String(bid.submitted),
      valid: bid.valid,
      status: bid.status,
      reasonText: bid.reasonText,
      checks: [
        { label: `Cap ${capBefore} >= ${size}u`, ok: hasCap },
        { label: `Bid > cost (${cost})`, ok: bid.submitted !== null && aboveCost },
        { label: `Bid <= ceil (${ceil})`, ok: bid.submitted !== null && withinCeil },
      ],
    };
  };

  let verdictTitle = 'NO VALID BID — ORDER UNSOLD';
  let verdictDetail = '';

  if (record.outcomeType === 'lower_bid_a') {
    verdictTitle = `SEAT A (${record.seatABotName.toUpperCase()}) WINS BY LOWER VALID BID`;
    verdictDetail = `Both bids valid (${record.bidA.submitted} vs ${record.bidB.submitted}). Lowest valid bid wins: ${record.seatABotName} pays ${cost} cost on bid ${record.winningBid} for +${record.profit} profit and spends ${size}u capacity.`;
  } else if (record.outcomeType === 'lower_bid_b') {
    verdictTitle = `SEAT B (${record.seatBBotName.toUpperCase()}) WINS BY LOWER VALID BID`;
    verdictDetail = `Both bids valid (${record.bidB.submitted} vs ${record.bidA.submitted}). Lowest valid bid wins: ${record.seatBBotName} pays ${cost} cost on bid ${record.winningBid} for +${record.profit} profit and spends ${size}u capacity.`;
  } else if (record.outcomeType === 'tie_seat_a') {
    verdictTitle = `EQUAL VALID BIDS (${record.winningBid}) — SEAT A TIE PRIORITY`;
    verdictDetail = `Both bots submitted valid bid ${record.winningBid}. Fixed seat priority awards ties to Seat A (${record.seatABotName} in Playing ${record.playingNumber}). Profit +${record.profit} (${record.winningBid} - ${cost}).`;
  } else if (record.outcomeType === 'only_valid_a') {
    verdictTitle = `SEAT A (${record.seatABotName.toUpperCase()}) WINS — SOLE VALID BID`;
    verdictDetail = `${record.seatBBotName} did not submit a valid bid (${record.bidB.reasonText}). ${record.seatABotName} wins at ${record.winningBid} for +${record.profit} profit (${record.winningBid} - ${cost} cost).`;
  } else if (record.outcomeType === 'only_valid_b') {
    verdictTitle = `SEAT B (${record.seatBBotName.toUpperCase()}) WINS — SOLE VALID BID`;
    verdictDetail = `${record.seatABotName} did not submit a valid bid (${record.bidA.reasonText}). ${record.seatBBotName} wins at ${record.winningBid} for +${record.profit} profit (${record.winningBid} - ${cost} cost).`;
  } else if (!record.feasible) {
    verdictTitle = 'UNPROFITABLE LOT — NO VALID BID POSSIBLE';
    verdictDetail = `Order requires ${size}u (cost ${cost}) with ceiling ${ceil}. Because no integer satisfies bid > ${cost} and bid <= ${ceil}, neither bot can bid validly; order goes to nobody.`;
  } else {
    verdictTitle = 'NO VALID BID — ORDER GOES TO NOBODY';
    verdictDetail = `${record.seatABotName}: ${record.bidA.reasonText}. ${record.seatBBotName}: ${record.bidB.reasonText}. Neither bot spent capacity or earned points.`;
  }

  return {
    sideA: inspectSide(record.bidA, record.capABefore, record.seatABotName, 'A'),
    sideB: inspectSide(record.bidB, record.capBBefore, record.seatBBotName, 'B'),
    verdictTitle,
    verdictDetail,
  };
}

/**
 * Find the most interesting order index in a duel for deterministic Replay screenshot framing
 * (prefers a Seat A tie-break or close contested win around orders 8..24).
 */
export function findHighlightOrderIndex(duel) {
  // First look for a Seat A tie-break in playing 1 or 2
  for (let i = 4; i < duel.allOrders.length; i++) {
    if (duel.allOrders[i].outcomeType === 'tie_seat_a') {
      return i;
    }
  }
  // Otherwise pick a tight two-valid-bid contest around orders 10..22
  let bestIdx = 14;
  let bestGap = 999;
  for (let i = 8; i < 24; i++) {
    const rec = duel.allOrders[i];
    if (rec.bidA.valid && rec.bidB.valid) {
      const gap = Math.abs(rec.bidA.submitted - rec.bidB.submitted);
      if (gap < bestGap) {
        bestGap = gap;
        bestIdx = i;
      }
    }
  }
  return bestIdx;
}
