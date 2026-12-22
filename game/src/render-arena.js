// Screen 1 Renderer: ARENA / LIVE DUEL (cover screenshot).
// Shows exact compact rules strip, bot/seed selectors, big illustrated auction floor
// (mascots facing off, delivery conveyor with crates, bid paddles, liquid capacity tanks,
// bid spread ruler), decision/why ledger line, transport controls, and 6 analog gauges.

import { DUEL_RULES, COMPACT_RULES_STRIP, PALETTE, FONTS, PLAYBACK_SPEEDS } from './config-palette-rules.js';
import {
  drawLedgerCard, drawCanvasButton, drawBadgePill, drawAnalogDialGauge,
  traceRoundedRect, fitTextWithEllipsis, drawText, drawCircle, drawLine,
} from './canvas-ui-kit.js';
import {
  drawBotMascot, drawCapacityLiquidTank, drawBidPaddle,
  drawDeliveryConveyorAndCrates, drawBidSpreadScale,
} from './render-mascots-stage.js';
import { getReplayFrame } from './replay-stepper.js';

/**
 * Render the complete Arena / Live Duel screen (logical 1280x800, y: 48..800).
 */
export function renderArenaScreen(ctx, appState, hitMap) {
  const { stepper, hoverPos, animTime } = appState;
  const duel = stepper.duel;
  const frame = getReplayFrame(stepper);
  const rec = frame.record;

  drawRulesRibbon(ctx, 18, 52, 1244, 24);
  drawMatchSelectorBar(ctx, hitMap, hoverPos, duel, frame);
  drawIllustratedAuctionStage(ctx, duel, frame, rec, frame.seatABot, frame.seatBBot, stepper.revealProgress, animTime);
  drawDecisionWhyBanner(ctx, rec, frame.seatABot, frame.seatBBot);
  drawTransportAndOrderStrip(ctx, hitMap, hoverPos, stepper, duel, frame);
  drawBottomSixGauges(ctx, duel, frame, rec, frame.seatABot, frame.seatBBot);
}

function drawRulesRibbon(ctx, x, y, w, h) {
  ctx.save();
  traceRoundedRect(ctx, x, y, w, h, 5);
  ctx.fillStyle = PALETTE.brassLight; ctx.fill();
  ctx.lineWidth = 1.1; ctx.strokeStyle = PALETTE.brass; ctx.stroke();
  drawText(ctx, COMPACT_RULES_STRIP, x + w * 0.5, y + h * 0.5 + 0.5, `700 11.5px ${FONTS.sans}`, PALETTE.ink, 'center');
  ctx.restore();
}

function drawMatchSelectorBar(ctx, hitMap, hoverPos, duel, frame) {
  drawLedgerCard(ctx, 18, 82, 1244, 44, { fill: PALETTE.cardBg, stroke: PALETTE.border, radius: 7, shadow: false });
  const isP1 = frame.playingNumber === 1;

  drawText(ctx, 'BOT 1', 30, 96, `700 10px ${FONTS.sans}`, PALETTE.inkMuted);
  drawText(ctx, isP1 ? 'SEAT A' : 'SEAT B', 30, 111, `600 9.5px ${FONTS.mono}`, PALETTE.inkFaint);
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 84, y: 90, w: 28, h: 28 }, { label: '◀', action: 'cycleBot1', payload: -1, fontSize: 11 });
  drawBotChip(ctx, 116, 90, 174, 28, duel.bot1);
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 294, y: 90, w: 28, h: 28 }, { label: '▶', action: 'cycleBot1', payload: 1, fontSize: 11 });

  drawBadgePill(
    ctx, 330, 91, 262, 26,
    isP1 ? `P1/2 · SEAT A (${duel.bot1.shortName}) WINS TIES` : `P2/2 SWAPPED · SEAT A (${duel.bot2.shortName}) TIES`,
    isP1 ? PALETTE.tealLight : PALETTE.copperLight, isP1 ? PALETTE.tealDark : PALETTE.copperDark,
    isP1 ? PALETTE.teal : PALETTE.copper,
  );

  drawText(ctx, 'BOT 2', 602, 96, `700 10px ${FONTS.sans}`, PALETTE.inkMuted);
  drawText(ctx, isP1 ? 'SEAT B' : 'SEAT A', 602, 111, `600 9.5px ${FONTS.mono}`, PALETTE.inkFaint);
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 656, y: 90, w: 28, h: 28 }, { label: '◀', action: 'cycleBot2', payload: -1, fontSize: 11 });
  drawBotChip(ctx, 688, 90, 174, 28, duel.bot2);
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 866, y: 90, w: 28, h: 28 }, { label: '▶', action: 'cycleBot2', payload: 1, fontSize: 11 });

  drawText(ctx, 'SEED', 908, 104, `700 10px ${FONTS.sans}`, PALETTE.inkMuted);
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 944, y: 90, w: 26, h: 28 }, { label: '-', action: 'stepSeed', payload: -1, mono: true, fontSize: 14 });
  drawBadgePill(ctx, 974, 90, 68, 28, String(duel.seed), PALETTE.paperDeep, PALETTE.ink, PALETTE.border, true);
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 1046, y: 90, w: 26, h: 28 }, { label: '+', action: 'stepSeed', payload: 1, mono: true, fontSize: 14 });
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 1076, y: 90, w: 56, h: 28 }, { label: 'Next', action: 'randomSeed', tone: 'brass', fontSize: 11 });
  drawBadgePill(ctx, 1140, 90, 112, 28, `HASH ${duel.logHash}`, '#27211B', '#F4E7C8', PALETTE.brass, true);
}

function drawBotChip(ctx, x, y, w, h, bot) {
  ctx.save();
  traceRoundedRect(ctx, x, y, w, h, 5);
  ctx.fillStyle = bot.accent || PALETTE.paperDeep; ctx.fill();
  ctx.lineWidth = 1.4; ctx.strokeStyle = bot.color; ctx.stroke();
  drawCircle(ctx, x + 14, y + h * 0.5, 6, bot.color);
  drawText(ctx, bot.name, x + 26, y + h * 0.5 + 0.5, `700 13px ${FONTS.sans}`, PALETTE.ink);
  drawText(ctx, bot.mascot.toUpperCase(), x + w - 8, y + h * 0.5 + 0.5, `600 10px ${FONTS.mono}`, PALETTE.inkMuted, 'right');
  ctx.restore();
}

function drawIllustratedAuctionStage(ctx, duel, frame, rec, seatABot, seatBBot, revealProgress, animTime) {
  const sx = 18, sy = 132, sw = 1244, sh = 354;
  drawLedgerCard(ctx, sx, sy, sw, sh, { fill: PALETTE.cardBg, stroke: PALETTE.borderStrong, radius: 10, doubleRule: true, shadow: true });

  ctx.save();
  traceRoundedRect(ctx, sx + 6, sy + 6, sw - 12, sh - 12, 7);
  ctx.clip();
  const wallGrad = ctx.createLinearGradient(sx, sy, sx, sy + sh);
  wallGrad.addColorStop(0, '#F8F2E4'); wallGrad.addColorStop(0.72, '#FBF7EE');
  wallGrad.addColorStop(0.721, '#EFE5D1'); wallGrad.addColorStop(1, '#E6D8BE');
  ctx.fillStyle = wallGrad; ctx.fillRect(sx + 6, sy + 6, sw - 12, sh - 12);

  for (let gx = sx + 64; gx < sx + sw; gx += 64) drawLine(ctx, gx, sy + 6, gx, sy + sh * 0.72, 'rgba(142, 125, 103, 0.14)', 1);
  drawLine(ctx, sx + 6, sy + sh * 0.72, sx + sw - 6, sy + sh * 0.72, PALETTE.border, 1.6);
  ctx.restore();

  const moodA = rec.winnerSeat === 'A' ? 'win' : rec.bidA.status === 'pass' ? 'pass' : 'idle';
  const moodB = rec.winnerSeat === 'B' ? 'win' : rec.bidB.status === 'pass' ? 'pass' : 'idle';

  // Left: Seat A Booth
  drawSeatHeaderPlaque(ctx, 36, 146, 360, 44, 'SEAT A · WINS TIES', seatABot, rec.scoreAAfter, frame.playingNumber === 1 ? frame.bot1Combined : frame.bot2Combined, true);
  drawCapacityLiquidTank(ctx, 44, 206, 48, 210, rec.capABefore, rec.capAAfter, seatABot.color, 'CAP A', revealProgress);
  drawBotMascot(ctx, seatABot.mascot, 186, 326, 1.38, 1, seatABot.color, moodA, animTime);
  drawBidPaddle(ctx, 330, 276, rec.bidA, rec.winnerSeat === 'A', rec.outcomeType === 'tie_seat_a', seatABot.color, revealProgress);
  ctx.font = `600 11.5px ${FONTS.sans}`;
  drawText(ctx, fitTextWithEllipsis(ctx, seatABot.tagline, 300), 238, 456, `600 11.5px ${FONTS.sans}`, PALETTE.inkSoft, 'center');

  // Right: Seat B Booth
  drawSeatHeaderPlaque(ctx, 884, 146, 360, 44, 'SEAT B', seatBBot, rec.scoreBAfter, frame.playingNumber === 1 ? frame.bot2Combined : frame.bot1Combined, false);
  drawCapacityLiquidTank(ctx, 1188, 206, 48, 210, rec.capBBefore, rec.capBAfter, seatBBot.color, 'CAP B', revealProgress);
  drawBotMascot(ctx, seatBBot.mascot, 1094, 326, 1.38, -1, seatBBot.color, moodB, animTime);
  drawBidPaddle(ctx, 950, 276, rec.bidB, rec.winnerSeat === 'B', false, seatBBot.color, revealProgress);
  ctx.font = `600 11.5px ${FONTS.sans}`;
  drawText(ctx, fitTextWithEllipsis(ctx, seatBBot.tagline, 300), 1042, 456, `600 11.5px ${FONTS.sans}`, PALETTE.inkSoft, 'center');

  // Center: Order Manifest, Crate Conveyor & Bid Spread Scale
  drawOrderManifestPlaque(ctx, 434, 146, 412, 112, rec, duel);
  drawDeliveryConveyorAndCrates(ctx, 434, 270, 412, 134, rec, animTime, revealProgress);

  drawLedgerCard(ctx, 434, 412, 412, 62, { fill: PALETTE.cardBg, stroke: PALETTE.borderLight, radius: 6, shadow: false });
  drawText(ctx, 'BID SPREAD RULER (0..28)', 446, 417, `700 9.5px ${FONTS.sans}`, PALETTE.inkMuted, 'left', 'top');
  drawText(ctx, rec.feasible ? `VALID BAND: ${rec.cost + 1}..${rec.priceCeiling}` : 'NO VALID BAND (CEIL <= COST)',
    834, 417, `700 9.5px ${FONTS.sans}`, rec.feasible ? PALETTE.sage : PALETTE.crimson, 'right', 'top');
  drawBidSpreadScale(ctx, 434, 424, 412, 46, rec, seatABot.color, seatBBot.color);
}

function drawSeatHeaderPlaque(ctx, x, y, w, h, seatTag, bot, playingScore, duelTotal, isSeatA) {
  ctx.save();
  traceRoundedRect(ctx, x, y, w, h, 7);
  ctx.fillStyle = bot.accent || PALETTE.paperDeep; ctx.fill();
  ctx.lineWidth = 1.6; ctx.strokeStyle = bot.color; ctx.stroke();

  const pillW = isSeatA ? 132 : 62;
  drawBadgePill(ctx, x + 8, y + 9, pillW, 24, seatTag, bot.color, '#FBF7EE');
  drawText(ctx, bot.name, x + pillW + 14, y + h * 0.5 + 1, `700 18px ${FONTS.serif}`, PALETTE.ink);
  drawText(ctx, `${playingScore} pts`, x + w - 10, y + 15, `800 17px ${FONTS.mono}`, PALETTE.ink, 'right');
  drawText(ctx, `DUEL TOTAL ${duelTotal}`, x + w - 10, y + 32, `700 10px ${FONTS.mono}`, PALETTE.inkMuted, 'right');
  ctx.restore();
}

function drawOrderManifestPlaque(ctx, x, y, w, h, rec, duel) {
  drawLedgerCard(ctx, x, y, w, h, { fill: '#FBF7EE', stroke: PALETTE.brass, radius: 8, shadow: true, headerHeight: 28, headerFill: '#2A2520' });
  drawText(ctx, `ORDER ${rec.orderNumber} / ${DUEL_RULES.ordersPerPlaying} · PLAYING ${rec.playingNumber} OF 2`, x + 12, y + 14.5, `700 12px ${FONTS.mono}`, '#F4E7C8');
  drawText(ctx, `SEED ${duel.seed}`, x + w - 12, y + 14.5, `700 11px ${FONTS.mono}`, '#C9B99F', 'right');

  const cols = [
    { label: 'ORDER SIZE', value: `${rec.orderSize} ${rec.orderSize === 1 ? 'UNIT' : 'UNITS'}`, sub: '1-5 crates', color: PALETTE.ink },
    { label: 'BASE COST', value: `${rec.cost} PTS`, sub: `${rec.orderSize} × 3/unit`, color: PALETTE.copperDark },
    { label: 'PRICE CEILING', value: `${rec.priceCeiling} PTS`, sub: rec.feasible ? `Max +${rec.priceCeiling - rec.cost} profit` : 'Unprofitable', color: rec.feasible ? PALETTE.tealDark : PALETTE.crimson },
  ];
  const colW = w / 3;
  for (let i = 0; i < cols.length; i++) {
    const cx = x + colW * i + colW * 0.5;
    if (i > 0) drawLine(ctx, x + colW * i, y + 36, x + colW * i, y + h - 10, PALETTE.borderLight, 1);
    drawText(ctx, cols[i].label, cx, y + 43, `700 10px ${FONTS.sans}`, PALETTE.inkMuted, 'center');
    drawText(ctx, cols[i].value, cx, y + 68, `800 22px ${FONTS.mono}`, cols[i].color, 'center');
    drawText(ctx, cols[i].sub, cx, y + 92, `600 10.5px ${FONTS.sans}`, PALETTE.inkSoft, 'center');
  }
}

function drawDecisionWhyBanner(ctx, rec, seatABot, seatBBot) {
  const bx = 18, by = 492, bw = 1244, bh = 44;
  const winBot = rec.winnerSeat === 'A' ? seatABot : rec.winnerSeat === 'B' ? seatBBot : null;
  drawLedgerCard(ctx, bx, by, bw, bh, { fill: winBot ? winBot.accent : PALETTE.paperDeep, stroke: winBot ? winBot.color : PALETTE.borderStrong, radius: 7, shadow: false });

  const badgeLabel = rec.outcomeType === 'tie_seat_a' ? 'TIE · SEAT A' : rec.winnerSeat ? `WIN · +${rec.profit} PTS` : 'UNSOLD';
  drawBadgePill(ctx, bx + 10, by + 9, 112, 26, badgeLabel, winBot ? winBot.color : PALETTE.inkMuted, '#FBF7EE', null, true);

  ctx.font = `700 15px ${FONTS.sans}`;
  drawText(ctx, fitTextWithEllipsis(ctx, rec.decisionLine, 910), bx + 136, by + bh * 0.5 + 0.5, `700 15px ${FONTS.sans}`, PALETTE.ink);

  const capSummary = rec.winnerSeat === 'A' ? `${seatABot.shortName} cap: ${rec.capABefore} -> ${rec.capAAfter}u`
    : rec.winnerSeat === 'B' ? `${seatBBot.shortName} cap: ${rec.capBBefore} -> ${rec.capBAfter}u`
    : `Caps unchanged (${rec.capAAfter}u / ${rec.capBAfter}u)`;
  drawText(ctx, capSummary, bx + bw - 14, by + bh * 0.5 + 0.5, `700 12px ${FONTS.mono}`, PALETTE.inkSoft, 'right');
}

function drawTransportAndOrderStrip(ctx, hitMap, hoverPos, stepper, duel, frame) {
  const tx = 18, ty = 544, tw = 1244, th = 70;
  drawLedgerCard(ctx, tx, ty, tw, th, { fill: PALETTE.cardBg, stroke: PALETTE.border, radius: 8, shadow: false });

  const by = ty + 18, bh = 34;
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 30, y: by, w: 36, h: bh }, { label: '|◀', action: 'seekOrder', payload: 0, fontSize: 12 });
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 72, y: by, w: 58, h: bh }, { label: '◀ Step', action: 'stepBack', fontSize: 11.5 });
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 136, y: by, w: 94, h: bh }, { label: stepper.playing ? '❚❚ Pause' : '▶ Play', action: 'togglePlay', tone: stepper.playing ? 'copper' : 'teal', fontSize: 12.5 });
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 236, y: by, w: 58, h: bh }, { label: 'Step ▶', action: 'stepForward', fontSize: 11.5 });
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 300, y: by, w: 36, h: bh }, { label: '▶|', action: 'seekOrder', payload: stepper.maxCursor, fontSize: 12 });
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 344, y: by, w: 44, h: bh }, { label: 'P1', action: 'seekOrder', payload: 0, active: frame.playingNumber === 1, mono: true, fontSize: 12 });
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 392, y: by, w: 44, h: bh }, { label: 'P2', action: 'seekOrder', payload: DUEL_RULES.ordersPerPlaying, active: frame.playingNumber === 2, mono: true, fontSize: 12 });
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 444, y: by, w: 58, h: bh }, { label: `${PLAYBACK_SPEEDS[stepper.speedIndex]}x`, action: 'cycleSpeed', tone: 'brass', mono: true, fontSize: 12 });
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 510, y: by, w: 96, h: bh }, { label: 'Replay ↗', action: 'switchScreen', payload: 'replay', fontSize: 11.5 });

  const stripX = 636, stripY = ty + 24, stripW = 610, cellW = stripW / DUEL_RULES.ordersPerPlaying;
  const playing = frame.playing, baseGlobal = frame.playingNumber === 1 ? 0 : DUEL_RULES.ordersPerPlaying;

  drawText(ctx, `PLAYING ${frame.playingNumber} ORDER LEDGER (CLICK ANY ORDER TO JUMP)`, stripX, ty + 8, `700 10px ${FONTS.sans}`, PALETTE.inkMuted, 'left', 'top');
  drawText(ctx, `P1: ${duel.playing1.scoreA}-${duel.playing1.scoreB} · P2: ${duel.playing2.scoreB}-${duel.playing2.scoreA} · FINAL: ${duel.bot1Total}-${duel.bot2Total}`,
    stripX + stripW, ty + 8, `700 10.5px ${FONTS.mono}`, PALETTE.inkSoft, 'right', 'top');

  for (let i = 0; i < playing.orders.length; i++) {
    const o = playing.orders[i], cx = stripX + i * cellW;
    const isCurrent = i === frame.record.orderIndex, isPast = i <= frame.record.orderIndex;
    const fill = !isPast ? PALETTE.paperDeep : o.winnerSeat === 'A' ? frame.seatABot.color : o.winnerSeat === 'B' ? frame.seatBBot.color : '#C2B7A3';

    traceRoundedRect(ctx, cx + 1, stripY, cellW - 2, 26, 3);
    ctx.fillStyle = fill; ctx.fill();
    if (isCurrent) { ctx.lineWidth = 2.4; ctx.strokeStyle = PALETTE.ink; ctx.stroke(); }

    drawText(ctx, String(i + 1), cx + cellW * 0.5, stripY + 13, `700 9px ${FONTS.mono}`, isPast && o.winnerSeat ? '#FBF7EE' : PALETTE.inkSoft, 'center');
    if (o.outcomeType === 'tie_seat_a' && isPast) drawCircle(ctx, cx + cellW * 0.5, stripY + 32, 2.5, PALETTE.brass);
    if (hitMap) hitMap.add({ x: cx, y: stripY - 2, w: cellW, h: 32 }, 'seekOrder', baseGlobal + i, 'pointer');
  }
}

function drawBottomSixGauges(ctx, duel, frame, rec, seatABot, seatBBot) {
  drawLedgerCard(ctx, 18, 622, 1244, 166, { fill: PALETTE.paperDeep, stroke: PALETTE.border, radius: 10, doubleRule: true, shadow: false });

  const maxScoreDial = Math.max(80, duel.bot1Total, duel.bot2Total, 100);
  const scoreATotal = frame.playingNumber === 1 ? frame.bot1Combined : frame.bot2Combined;
  const scoreBTotal = frame.playingNumber === 1 ? frame.bot2Combined : frame.bot1Combined;

  const gauges = [
    { label: `CAP A · ${seatABot.shortName}`, sublabel: `of ${DUEL_RULES.startingCapacity} units`, value: rec.capAAfter, min: 0, max: DUEL_RULES.startingCapacity, displayValue: `${rec.capAAfter}u`, accentColor: seatABot.color, ticks: 6 },
    { label: `SCORE A · P${frame.playingNumber}`, sublabel: `Duel ${scoreATotal} pts`, value: rec.scoreAAfter, min: 0, max: maxScoreDial, displayValue: String(rec.scoreAAfter), accentColor: seatABot.color, ticks: 5 },
    { label: 'ORDERS LEFT', sublabel: `Order ${rec.orderNumber}/30`, value: frame.ordersLeftInPlaying, min: 0, max: DUEL_RULES.ordersPerPlaying, displayValue: String(frame.ordersLeftInPlaying), accentColor: PALETTE.brass, ticks: 6 },
    { label: 'AVG PROFIT', sublabel: `${frame.wonCountInPlaying} won lots`, value: frame.avgProfitPerWonOrder, min: 0, max: 16, displayValue: `+${frame.avgProfitPerWonOrder.toFixed(1)}`, accentColor: PALETTE.sage, ticks: 8 },
    { label: `SCORE B · P${frame.playingNumber}`, sublabel: `Duel ${scoreBTotal} pts`, value: rec.scoreBAfter, min: 0, max: maxScoreDial, displayValue: String(rec.scoreBAfter), accentColor: seatBBot.color, ticks: 5 },
    { label: `CAP B · ${seatBBot.shortName}`, sublabel: `of ${DUEL_RULES.startingCapacity} units`, value: rec.capBAfter, min: 0, max: DUEL_RULES.startingCapacity, displayValue: `${rec.capBAfter}u`, accentColor: seatBBot.color, ticks: 6 },
  ];

  for (let i = 0; i < gauges.length; i++) {
    drawAnalogDialGauge(ctx, 128 + i * 205, 706, 68, gauges[i]);
  }
}
