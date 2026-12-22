// Deterministic screenshot state router (?shot=1-arena|2-replay|3-leaderboard|4-compare-dev&seed=...)
// Sets exact screen, matchup, order cursor, and verification banners with zero user interaction.

import { SCREEN_IDS, normalizeSeed } from './config-palette-rules.js';
import { getBotById, listBuiltinBots } from './bot-interface.js';
import { runSealedBidDuel } from './duel-engine-sealed-bid.js';
import { createReplayStepper, findHighlightOrderIndex } from './replay-stepper.js';
import { runRoundRobinLeague } from './leaderboard-round-robin.js';
import { createDefaultComparisonConfig, runVersionComparison } from './version-comparison.js';
import { verifyDuelLogDeterminism } from './duel-log-export-import-json.js';

/**
 * Parse ?shot= and ?seed= query parameters from window.location.search (or a provided search string).
 */
export function parseShotParams(searchString) {
  const search =
    typeof searchString === 'string'
      ? searchString
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
  const params = new URLSearchParams(search);
  const rawShot = (params.get('shot') || '').trim().toLowerCase();
  const rawSeed = params.get('seed');
  const seed = rawSeed !== null && rawSeed !== '' ? normalizeSeed(rawSeed) : null;
  return { shot: rawShot, seed };
}

/**
 * Apply deterministic state corresponding to the requested ?shot= parameter.
 * Returns true if a screenshot preset was applied.
 */
export function applyDeterministicShotState(appState, shotParams) {
  const { shot, seed } = shotParams || parseShotParams();
  if (!shot) return false;

  const bots = listBuiltinBots();
  const marge = getBotById('marge') || bots[0];
  const sprint = getBotById('sprint') || bots[1];
  const taktik = getBotById('taktik') || bots[2];

  // Freeze smooth animations at a clean deterministic pose for crisp captures
  appState.isShotMode = true;
  appState.animTime = 1.25;

  if (shot === '1-arena' || shot === 'arena') {
    const duelSeed = seed ?? 4363;
    const duel = runSealedBidDuel(marge, sprint, duelSeed);
    appState.activeScreen = SCREEN_IDS.ARENA;
    appState.bot1Index = bots.findIndex((b) => b.id === marge.id);
    appState.bot2Index = bots.findIndex((b) => b.id === sprint.id);
    appState.seed = duelSeed;
    // Mid-play around order 17 (index 16) with both bids revealed and 3 crates on conveyor
    let targetIdx = 16;
    const o16 = duel.playing1.orders[16];
    if (!o16 || !o16.bidA.valid || !o16.bidB.valid) {
      for (let i = 14; i <= 20; i++) {
        const o = duel.playing1.orders[i];
        if (o && o.bidA.valid && o.bidB.valid && o.winnerSeat !== null) {
          targetIdx = i;
          break;
        }
      }
    }
    appState.stepper = createReplayStepper(duel, targetIdx);
    appState.stepper.playing = false;
    appState.stepper.revealProgress = 1;
    appState.duelForDev = duel;
    return true;
  }

  if (shot === '2-replay' || shot === 'replay') {
    const duelSeed = seed ?? 4363;
    const duel = runSealedBidDuel(marge, sprint, duelSeed);
    const highlightIdx = findHighlightOrderIndex(duel);
    appState.activeScreen = SCREEN_IDS.REPLAY;
    appState.bot1Index = bots.findIndex((b) => b.id === marge.id);
    appState.bot2Index = bots.findIndex((b) => b.id === sprint.id);
    appState.seed = duelSeed;
    appState.stepper = createReplayStepper(duel, highlightIdx);
    appState.stepper.playing = false;
    appState.stepper.revealProgress = 1;
    appState.duelForDev = duel;
    return true;
  }

  if (shot === '3-leaderboard' || shot === 'leaderboard') {
    const leagueSeed = seed ?? 7712;
    appState.activeScreen = SCREEN_IDS.LEADERBOARD;
    appState.leagueSeed = leagueSeed;
    appState.league = runRoundRobinLeague(bots, leagueSeed);
    appState.selectedMatrixCell = { row: 0, col: 2 };
    return true;
  }

  if (shot === '4-compare-dev' || shot === 'compare-dev' || shot === 'compare') {
    const cmpSeed = seed ?? 3104;
    appState.activeScreen = SCREEN_IDS.COMPARE_DEV;
    appState.compareConfig = createDefaultComparisonConfig(cmpSeed);
    appState.comparison = runVersionComparison(appState.compareConfig);
    appState.compareScrollOffset = 0;
    const devDuel = runSealedBidDuel(taktik, sprint, cmpSeed);
    appState.duelForDev = devDuel;
    const ver = verifyDuelLogDeterminism(devDuel);
    appState.devStatusOk = ver.verified;
    appState.devStatusMessage = ver.message;
    return true;
  }

  return false;
}
