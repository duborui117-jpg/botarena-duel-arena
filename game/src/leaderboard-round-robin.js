// Deterministic round-robin league runner across all built-in bots.
// For N=6 bots, runs all N*(N-1) = 30 ordered duels (every pair, both starting seat orders),
// computes standings (3 pts win / 1 pt draw / 0 loss), average scores, and 6x6 results matrix.

import { DUEL_RULES, normalizeSeed } from './config-palette-rules.js';
import { hashStringFnv1a32, formatHashHex } from './seeded-prng-hash.js';
import { runSealedBidDuel } from './duel-engine-sealed-bid.js';

/**
 * Derive a deterministic per-matchup seed from the league seed and ordered pair indices.
 */
export function deriveLeagueMatchSeed(leagueSeed, rowIdx, colIdx) {
  const clean = normalizeSeed(leagueSeed);
  const raw = hashStringFnv1a32(`botarena:league:v1:${clean}:${rowIdx}x${colIdx}`);
  return (raw % 899999) + 100000;
}

/**
 * Run a complete deterministic round-robin league of all supplied bots (both seat orders).
 */
export function runRoundRobinLeague(bots, leagueSeedInput) {
  const leagueSeed = normalizeSeed(leagueSeedInput);
  const n = bots.length;
  const duels = [];
  const matrix = Array.from({ length: n }, () => Array(n).fill(null));

  const statsMap = new Map();
  for (let i = 0; i < n; i++) {
    statsMap.set(bots[i].id, {
      bot: bots[i],
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      leaguePoints: 0,
      totalScore: 0,
      totalOppScore: 0,
      ordersWon: 0,
      tieBreakWins: 0,
      capacityUsed: 0,
      capacityAvailable: 0,
      bestDuelScore: -1,
    });
  }

  let highestDuelScore = { score: -1, botName: '', oppName: '', seed: leagueSeed, duel: null };
  let closestMargin = { gap: 9999, duel: null };
  let totalDraws = 0;
  let totalTieBreaks = 0;
  let totalUnsold = 0;
  let totalOrdersPlayed = 0;

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (r === c) continue;
      const botA = bots[r];
      const botB = bots[c];
      const matchSeed = deriveLeagueMatchSeed(leagueSeed, r, c);
      const duel = runSealedBidDuel(botA, botB, matchSeed);

      duels.push(duel);
      matrix[r][c] = {
        rowBotId: botA.id,
        colBotId: botB.id,
        rowScore: duel.bot1Total,
        colScore: duel.bot2Total,
        winnerSide: duel.winnerSide,
        seed: matchSeed,
        logHash: duel.logHash,
        duel,
      };

      const stA = statsMap.get(botA.id);
      const stB = statsMap.get(botB.id);

      stA.played += 1;
      stB.played += 1;
      stA.totalScore += duel.bot1Total;
      stA.totalOppScore += duel.bot2Total;
      stB.totalScore += duel.bot2Total;
      stB.totalOppScore += duel.bot1Total;
      stA.ordersWon += duel.totalWinsBot1;
      stB.ordersWon += duel.totalWinsBot2;
      stA.capacityUsed += duel.totalCapacityUsedBot1;
      stB.capacityUsed += duel.totalCapacityUsedBot2;
      stA.capacityAvailable += DUEL_RULES.startingCapacity * 2;
      stB.capacityAvailable += DUEL_RULES.startingCapacity * 2;
      if (duel.bot1Total > stA.bestDuelScore) stA.bestDuelScore = duel.bot1Total;
      if (duel.bot2Total > stB.bestDuelScore) stB.bestDuelScore = duel.bot2Total;

      if (duel.winnerSide === 'bot1') {
        stA.wins += 1;
        stA.leaguePoints += DUEL_RULES.winLeaguePoints;
        stB.losses += 1;
      } else if (duel.winnerSide === 'bot2') {
        stB.wins += 1;
        stB.leaguePoints += DUEL_RULES.winLeaguePoints;
        stA.losses += 1;
      } else {
        stA.draws += 1;
        stB.draws += 1;
        stA.leaguePoints += DUEL_RULES.drawLeaguePoints;
        stB.leaguePoints += DUEL_RULES.drawLeaguePoints;
        totalDraws += 1;
      }

      // Count tie-break wins per bot
      for (let k = 0; k < duel.allOrders.length; k++) {
        const rec = duel.allOrders[k];
        if (rec.outcomeType === 'tie_seat_a') {
          const winnerStat = statsMap.get(rec.winnerBotId);
          if (winnerStat) winnerStat.tieBreakWins += 1;
        }
      }

      if (duel.bot1Total > highestDuelScore.score) {
        highestDuelScore = {
          score: duel.bot1Total,
          botName: botA.name,
          oppName: botB.name,
          seed: matchSeed,
          duel,
        };
      }
      if (duel.bot2Total > highestDuelScore.score) {
        highestDuelScore = {
          score: duel.bot2Total,
          botName: botB.name,
          oppName: botA.name,
          seed: matchSeed,
          duel,
        };
      }

      const gap = Math.abs(duel.bot1Total - duel.bot2Total);
      if (gap < closestMargin.gap) {
        closestMargin = { gap, duel };
      }

      totalTieBreaks += duel.totalTieBreaks;
      totalUnsold += duel.totalUnsold;
      totalOrdersPlayed += duel.allOrders.length;
    }
  }

  const standings = computeStandingsTable([...statsMap.values()]);
  const aggregateHash = formatHashHex(
    hashStringFnv1a32(duels.map((d) => d.logHash).join('|')),
  );

  const totalCapUsed = standings.reduce((s, r) => s + r.capacityUsed, 0);
  const totalCapAvail = standings.reduce((s, r) => s + r.capacityAvailable, 0);

  return {
    leagueSeed,
    bots,
    duelCount: duels.length,
    duels,
    standings,
    matrix,
    aggregateHash,
    summary: {
      champion: standings[0] || null,
      highestDuelScore,
      closestMargin,
      totalDraws,
      totalTieBreaks,
      unsoldRatePct: totalOrdersPlayed > 0 ? (totalUnsold / totalOrdersPlayed) * 100 : 0,
      avgCapUtilPct: totalCapAvail > 0 ? (totalCapUsed / totalCapAvail) * 100 : 0,
    },
  };
}

/**
 * Sort league rows deterministically by League Points, then Avg Score, then Total Score, then Name.
 */
export function computeStandingsTable(rows) {
  const enriched = rows.map((row) => ({
    ...row,
    avgScore: row.played > 0 ? row.totalScore / row.played : 0,
    avgMargin: row.played > 0 ? (row.totalScore - row.totalOppScore) / row.played : 0,
    winRate: row.played > 0 ? row.wins / row.played : 0,
    capUtilPct: row.capacityAvailable > 0 ? (row.capacityUsed / row.capacityAvailable) * 100 : 0,
  }));

  enriched.sort((a, b) => {
    if (b.leaguePoints !== a.leaguePoints) return b.leaguePoints - a.leaguePoints;
    if (Math.abs(b.avgScore - a.avgScore) > 1e-9) return b.avgScore - a.avgScore;
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    return a.bot.id.localeCompare(b.bot.id);
  });

  return enriched.map((row, idx) => ({
    rank: idx + 1,
    ...row,
  }));
}
