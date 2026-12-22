[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/duborui117-jpg/botarena-duel-arena/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/duborui117-jpg/botarena-duel-arena/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

# BotArena — Sealed-Bid Logistics Duel Arena

BotArena is a deterministic, replayable 2-bot sealed-bid delivery auction arena built as a zero-dependency static Canvas 2D web application.

## How to Open

1. Start the local static server (Node 22+):
   ```bash
   node serve.ts
   ```
2. Open **http://localhost:8080** in desktop Chrome.
3. To build the entry dossier locally:
   ```bash
   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
   ```

## Exact Duel Rules

- **30 delivery orders** per playing. Each order requires **1–5 capacity units** and has an integer **price ceiling of 8–28 points**.
- Each bot starts **each of the two playings** with **24 capacity units**.
- On every order, both bots see the order size, price ceiling, and remaining capacities, and submit one hidden integer bid or pass (`null`).
- **Validity**: a bid is valid only if it is an integer strictly above the bot's cost (**3 points per unit**, i.e. `bid > 3 * orderSize`), not above the ceiling (`bid <= priceCeiling`), and the bot has enough remaining capacity (`myCapacity >= orderSize`).
- **Resolution**: the **lowest valid bid wins**. Equal valid bids break by **fixed seat priority (Seat A wins ties)**. If neither bot submits a valid bid, the order goes to nobody.
- **Payout**: the winner spends `orderSize` capacity and earns `bid - 3 * orderSize` profit points.
- **Seat Swap**: every 30-order sequence is played **twice with seats swapped** (fresh 24 capacity each playing). Higher combined score across both playings wins the duel; equal totals result in a draw.

## Screens & Keyboard Shortcuts

- **`1` Arena / Live Duel**: Choose any two built-in bots and seed; watch order-by-order sealed-bid reveals with animated mascots, conveyor crates, bid paddles, liquid capacity tanks, decision ledger line, and 6 analog gauges.
- **`2` Replay**: Open any duel by seed, inspect the 48px Seed and Duel Log Hash, scrub all 60 orders across both playings, view cumulative profit curves, and inspect full validity & tie-break explanations.
- **`3` Leaderboard**: Deterministic round-robin league of all 6 built-in bots (30 duels = 15 pairs × both starting seat orders), ranked by league points (3 win / 1 draw / 0 loss), average score, and interactive 6×6 head-to-head matrix.
- **`4` Compare & Dev**: Compare **Taktik v1** vs **Taktik v2** (with live margin, reserve, and monopoly-harvest controls) against 3 opponents across 3 fixed seeds, inspect exact orders where outcomes changed, read the bot interface specification, and export/import/verify canonical duel log JSON.

| Key | Action |
|---|---|
| `1` – `4` | Switch between Arena, Replay, Leaderboard, Compare & Dev |
| `Space` | Play / Pause live duel |
| `←` / `→` | Step backward / forward one order |
| `Home` / `End` | Jump to first / last order |
| `R` | Rerun current seed from Order 1 |
| `M` | Mute / unmute soft WebAudio foley |

## Bot Interface

A bot is a pure deterministic JavaScript function receiving visible order state and returning an integer bid or `null` to pass:

```js
/**
 * @param {object} state
 * @param {number} state.orderIndex   - 0..29 within current playing
 * @param {number} state.ordersLeft   - 30..1 orders remaining including this one
 * @param {number} state.orderSize    - 1..5 capacity units required
 * @param {number} state.priceCeiling - 8..28 maximum allowed bid
 * @param {number} state.myCapacity   - 0..24 bot's remaining capacity
 * @param {number} state.oppCapacity  - 0..24 opponent's remaining capacity
 * @param {number} state.myScore      - bot's score so far in this playing
 * @param {number} state.oppScore     - opponent's score so far in this playing
 * @param {'A'|'B'} state.seat        - current seat ('A' wins ties)
 * @param {object} state.rng          - deterministic seeded RNG ({ nextFloat(), nextInt(n), nextRange(min, max) })
 * @returns {number | null}           - integer bid or null to pass
 */
export function myCustomBot(state) {
  const cost = 3 * state.orderSize;
  if (state.myCapacity < state.orderSize || state.priceCeiling <= cost) {
    return null;
  }
  const spread = state.priceCeiling - cost;
  return cost + Math.max(1, Math.round(spread * 0.5));
}
```

## How to Add a Bot

1. Open `game/src/builtin-bots-sprint-marge-taktik.js` and define a bot descriptor with `id`, `name`, `tagline`, `mascot` (`'hare'|'fox'|'owl'|'dice'|'hawk'|'tortoise'`), `color`, `accent`, and `decide(state)`.
2. Register it in `registerBuiltinBots()` (which uses `registerBot()` from `game/src/bot-interface.js`).
3. Keep your bot strictly deterministic: use only `state.rng` (never `Math.random()` or wall-clock time) so every duel seed produces an identical canonical log hash across runs and replays.

## Determinism & Screenshots

- All randomness uses Mulberry32 seeded PRNG streams (`game/src/seeded-prng-hash.js`).
- Every completed duel computes a canonical JSON log and deterministic 8-hex-character FNV-1a log hash shown on the Arena and Replay screens.
- Deterministic screenshot routes are wired in `game/src/shots.js` and configured in `shots.json`:
  - `?shot=1-arena&seed=4363`
  - `?shot=2-replay&seed=4363`
  - `?shot=3-leaderboard&seed=7712`
  - `?shot=4-compare-dev&seed=3104`
