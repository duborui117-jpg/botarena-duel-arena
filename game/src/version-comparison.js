// Deterministic Bot Version Comparison workbench:
// Runs Taktik v1 (baseline) vs Taktik v2 (tunable margin, reserve, and monopoly harvest)
// against the same three opponents across the same three seeds, computing score deltas
// and extracting every exact order where the two versions produced different results.

import { PALETTE, normalizeSeed } from './config-palette-rules.js';
import { getBotById } from './bot-interface.js';
import { createTaktikVariantBot } from './builtin-bots-sprint-marge-taktik.js';
import { runSealedBidDuel } from './duel-engine-sealed-bid.js';

/**
 * Create the default configuration for Taktik v1 vs Taktik v2 comparison.
 */
export function createDefaultComparisonConfig(baseSeedInput = 3104) {
  return {
    baseSeed: normalizeSeed(baseSeedInput),
    opponentIds: ['sprint', 'marge', 'sniper'],
    v1Params: {
      marginFactor: 0.56,
      reserveBias: 0.25,
      monopolyHarvest: false,
      minUnitProfit: 1.15,
    },
    v2Params: {
      marginFactor: 0.42,
      reserveBias: 0.48,
      monopolyHarvest: true,
      minUnitProfit: 1.35,
    },
  };
}

/**
 * Extract every individual order across two matched duels where bot version X and version Y
 * achieved different outcomes (different winner, winning bid, or profit for the test bot).
 */
export function extractChangedOrders(duelV1, duelV2, opponent, seed) {
  const diffs = [];
  const totalOrders = Math.min(duelV1.allOrders.length, duelV2.allOrders.length);

  for (let i = 0; i < totalOrders; i++) {
    const o1 = duelV1.allOrders[i];
    const o2 = duelV2.allOrders[i];

    // Bot under test is bot1: Seat A in Playing 1, Seat B in Playing 2
    const testSeat = o1.playingNumber === 1 ? 'A' : 'B';
    const bid1 = testSeat === 'A' ? o1.bidA : o1.bidB;
    const bid2 = testSeat === 'A' ? o2.bidA : o2.bidB;
    const won1 = o1.winnerSeat === testSeat;
    const won2 = o2.winnerSeat === testSeat;
    const profit1 = won1 ? o1.profit : 0;
    const profit2 = won2 ? o2.profit : 0;
    const oppProfit1 = o1.winnerSeat !== null && !won1 ? o1.profit : 0;
    const oppProfit2 = o2.winnerSeat !== null && !won2 ? o2.profit : 0;

    const changed =
      won1 !== won2 ||
      profit1 !== profit2 ||
      o1.winnerSeat !== o2.winnerSeat ||
      bid1.submitted !== bid2.submitted;

    if (!changed) continue;

    // Prioritize orders where score/winner actually changed
    const outcomeChanged = won1 !== won2 || profit1 !== profit2 || o1.winnerSeat !== o2.winnerSeat;
    if (!outcomeChanged) continue;

    const netSwing = (profit2 - oppProfit2) - (profit1 - oppProfit1);

    diffs.push({
      seed,
      opponentId: opponent.id,
      opponentName: opponent.name,
      globalIndex: i,
      playingNumber: o1.playingNumber,
      orderNumber: o1.orderNumber,
      orderSize: o1.orderSize,
      cost: o1.cost,
      priceCeiling: o1.priceCeiling,
      v1Bid: bid1.submitted === null ? 'PASS' : String(bid1.submitted),
      v2Bid: bid2.submitted === null ? 'PASS' : String(bid2.submitted),
      v1Won: won1,
      v2Won: won2,
      v1Profit: profit1,
      v2Profit: profit2,
      profitDelta: profit2 - profit1,
      netSwing,
      v1WinnerLabel: o1.winnerSeat === null ? 'None' : (won1 ? 'v1' : opponent.shortName),
      v2WinnerLabel: o2.winnerSeat === null ? 'None' : (won2 ? 'v2' : opponent.shortName),
      duelV1,
      duelV2,
    });
  }

  return diffs;
}

/**
 * Run Taktik v1 vs Taktik v2 against the same 3 opponents across 3 deterministic seeds
 * (9 duels per version = 540 orders compared).
 */
export function runVersionComparison(config) {
  const baseSeed = normalizeSeed(config.baseSeed);
  const seeds = [baseSeed, baseSeed + 101, baseSeed + 202];

  const botV1 = createTaktikVariantBot(
    'taktik-v1',
    'Taktik v1',
    config.v1Params,
    PALETTE.copper,
    PALETTE.copperLight,
  );
  const botV2 = createTaktikVariantBot(
    'taktik-v2',
    'Taktik v2',
    config.v2Params,
    PALETTE.teal,
    PALETTE.tealLight,
  );

  const opponents = config.opponentIds
    .map((id) => getBotById(id))
    .filter(Boolean);

  const perOpponent = [];
  const allDiffs = [];

  let v1TotalScore = 0;
  let v2TotalScore = 0;
  let v1Wins = 0;
  let v1Draws = 0;
  let v1Losses = 0;
  let v2Wins = 0;
  let v2Draws = 0;
  let v2Losses = 0;

  for (let oi = 0; oi < opponents.length; oi++) {
    const opp = opponents[oi];
    let oppV1Score = 0;
    let oppV2Score = 0;
    let oppV1Wins = 0;
    let oppV2Wins = 0;
    let oppChangedCount = 0;

    for (let si = 0; si < seeds.length; si++) {
      const seed = seeds[si];
      const duelV1 = runSealedBidDuel(botV1, opp, seed);
      const duelV2 = runSealedBidDuel(botV2, opp, seed);

      oppV1Score += duelV1.bot1Total;
      oppV2Score += duelV2.bot1Total;
      v1TotalScore += duelV1.bot1Total;
      v2TotalScore += duelV2.bot1Total;

      if (duelV1.winnerSide === 'bot1') { v1Wins++; oppV1Wins++; }
      else if (duelV1.winnerSide === 'draw') v1Draws++;
      else v1Losses++;

      if (duelV2.winnerSide === 'bot1') { v2Wins++; oppV2Wins++; }
      else if (duelV2.winnerSide === 'draw') v2Draws++;
      else v2Losses++;

      const diffs = extractChangedOrders(duelV1, duelV2, opp, seed);
      oppChangedCount += diffs.length;
      for (let d = 0; d < diffs.length; d++) {
        allDiffs.push(diffs[d]);
      }
    }

    perOpponent.push({
      opponent: opp,
      v1Score: oppV1Score,
      v2Score: oppV2Score,
      delta: oppV2Score - oppV1Score,
      v1Wins: oppV1Wins,
      v2Wins: oppV2Wins,
      changedOrders: oppChangedCount,
    });
  }

  // Sort diffs by absolute profit impact descending, then seed/order deterministically
  const sortedDiffs = [...allDiffs].sort((a, b) => {
    const absDelta = Math.abs(b.netSwing) - Math.abs(a.netSwing);
    if (absDelta !== 0) return absDelta;
    if (a.seed !== b.seed) return a.seed - b.seed;
    return a.globalIndex - b.globalIndex;
  });

  const totalDuels = opponents.length * seeds.length;
  const totalOrdersCompared = totalDuels * 60;
  const scoreDelta = v2TotalScore - v1TotalScore;

  return {
    config,
    seeds,
    botV1,
    botV2,
    opponents,
    totalDuels,
    totalOrdersCompared,
    v1TotalScore,
    v2TotalScore,
    scoreDelta,
    avgDeltaPerDuel: totalDuels > 0 ? scoreDelta / totalDuels : 0,
    v1Record: { wins: v1Wins, draws: v1Draws, losses: v1Losses },
    v2Record: { wins: v2Wins, draws: v2Draws, losses: v2Losses },
    perOpponent,
    changedOrders: sortedDiffs,
    totalChangedOrders: allDiffs.length,
  };
}
