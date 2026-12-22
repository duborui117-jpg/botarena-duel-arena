// Exact BotArena sealed-bid duel rules, warm paper/ink + teal/copper auction-house palette,
// and logical 1280x800 canvas layout metrics.

export const DUEL_RULES = Object.freeze({
  ordersPerPlaying: 30,
  totalPlayings: 2,
  totalOrdersPerDuel: 60,
  minOrderSize: 1,
  maxOrderSize: 5,
  minPriceCeiling: 8,
  maxPriceCeiling: 28,
  costPerUnit: 3,
  startingCapacity: 24,
  tiePrioritySeat: 'A',
  winLeaguePoints: 3,
  drawLeaguePoints: 1,
  lossLeaguePoints: 0,
  schemaVersion: 'botarena-duel-v1',
});

export const COMPACT_RULES_STRIP =
  '30 orders · 1-5 units · ceiling 8-28 · cost 3/unit · bid>cost, <=ceiling · lowest wins · ties: Seat A · played twice, seats swapped · 24 capacity each playing';

export const STAGE_SIZE = Object.freeze({
  width: 1280,
  height: 800,
  headerHeight: 48,
});

export const PALETTE = Object.freeze({
  // Warm archival paper and ink surfaces
  paperBg: '#F4EDE0',
  paperDeep: '#EAE0CC',
  paperRule: '#DDD0B8',
  cardBg: '#FBF7EE',
  cardAlt: '#F3EBD9',
  cardDark: '#2A2520',
  cardDarkBorder: '#473D34',
  ink: '#221C16',
  inkSoft: '#4D4237',
  inkMuted: '#736555',
  inkFaint: '#9E8F7B',
  border: '#8E7D67',
  borderStrong: '#4A3E32',
  borderLight: '#CFC1AA',

  // Primary auction-house accents: teal & copper + antique brass
  teal: '#1D6A6B',
  tealDark: '#124647',
  tealLight: '#D8ECEB',
  tealMid: '#2D8A8B',

  copper: '#C35A32',
  copperDark: '#8B391B',
  copperLight: '#F7E1D6',
  copperMid: '#DA744B',

  brass: '#B6842A',
  brassDark: '#7C5817',
  brassLight: '#F4E7C8',

  sage: '#3C6E4E',
  sageLight: '#DCECE0',
  crimson: '#A83838',
  crimsonLight: '#F5DDDD',
  slate: '#354F73',
  slateLight: '#DEE6F2',
  plum: '#7A3554',
  plumLight: '#F1DFEA',
  olive: '#5A6B3A',
  oliveLight: '#E5ECD8',

  // Conveyor & wooden crate tones
  woodLight: '#D8B480',
  woodMid: '#BC9158',
  woodDark: '#876034',
  beltBase: '#3A342E',
  beltSlat: '#50473F',
  beltHighlight: '#6C6055',
  glassTint: 'rgba(255, 252, 245, 0.55)',
  shadow: 'rgba(34, 28, 22, 0.14)',
  shadowStrong: 'rgba(34, 28, 22, 0.24)',
});

export const FONTS = Object.freeze({
  serif: 'Georgia, "Times New Roman", serif',
  sans: '"Trebuchet MS", "Segoe UI", system-ui, sans-serif',
  mono: '"Cascadia Mono", "Consolas", "Liberation Mono", monospace',
});

export const SCREEN_IDS = Object.freeze({
  ARENA: 'arena',
  REPLAY: 'replay',
  LEADERBOARD: 'leaderboard',
  COMPARE_DEV: 'compare-dev',
});

export const SCREEN_TABS = Object.freeze([
  { id: SCREEN_IDS.ARENA, key: '1', label: '1 · Arena' },
  { id: SCREEN_IDS.REPLAY, key: '2', label: '2 · Replay' },
  { id: SCREEN_IDS.LEADERBOARD, key: '3', label: '3 · Leaderboard' },
  { id: SCREEN_IDS.COMPARE_DEV, key: '4', label: '4 · Compare & Dev' },
]);

export const PLAYBACK_SPEEDS = Object.freeze([0.5, 1, 2, 4]);

export function clampNumber(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function normalizeSeed(seed) {
  const parsed = Number(seed);
  if (!Number.isFinite(parsed)) return 4207;
  const intVal = Math.abs(Math.trunc(parsed)) % 999999;
  return intVal === 0 ? 1 : intVal;
}
