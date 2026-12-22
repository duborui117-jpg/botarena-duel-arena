// Screen 2 (REPLAY), Screen 3 (LEADERBOARD), and Screen 4 (VERSION COMPARISON + DEVELOPER)
// renderers built on the warm paper/ink + teal/copper auction-house Canvas 2D UI kit.

import { PALETTE, FONTS, clampNumber } from './config-palette-rules.js';
import {
  drawLedgerCard, drawCanvasButton, drawBadgePill, traceRoundedRect,
  fitTextWithEllipsis, drawWrappedText, drawText, drawCircle, drawLine,
} from './canvas-ui-kit.js';
import { drawBotMascot, drawMiniMascotBadge, drawBidSpreadScale } from './render-mascots-stage.js';
import { getReplayFrame, computeProfitTimeline, explainOrderOutcomeDetailed } from './replay-stepper.js';
import { formatBotInterfaceDocLines } from './bot-interface.js';
import { formatDuelLogSnippet } from './duel-log-export-import-json.js';

// ============================================================================
// SCREEN 2: REPLAY — 48px SEED & LOG HASH, 60-Order Timeline, Why Box & Chart
// ============================================================================

export function renderReplayScreen(ctx, appState, hitMap) {
  const { stepper, hoverPos } = appState;
  const duel = stepper.duel;
  const frame = getReplayFrame(stepper);
  const rec = frame.record;
  const detail = explainOrderOutcomeDetailed(rec);

  drawReplaySeedHashHero(ctx, hitMap, hoverPos, duel);
  drawReplayTimelineScrubber(ctx, hitMap, stepper, duel, frame);
  drawReplayOrderWhyPanel(ctx, frame, rec, detail);
  drawReplayProfitChart(ctx, duel, frame);
  drawReplayOrderLedgerTable(ctx, hitMap, hoverPos, duel, frame);
}

function drawReplaySeedHashHero(ctx, hitMap, hoverPos, duel) {
  drawLedgerCard(ctx, 18, 56, 1244, 96, { fill: '#27211B', stroke: PALETTE.brass, radius: 10, shadow: true });

  drawText(ctx, 'DUEL SEED (DETERMINISTIC)', 36, 66, `700 11px ${FONTS.sans}`, '#C9B99F', 'left', 'top');
  drawText(ctx, String(duel.seed), 36, 132, `800 48px ${FONTS.mono}`, '#FBF7EE', 'left', 'alphabetic');
  drawLine(ctx, 286, 68, 286, 140, '#4B4035', 1.5);

  drawText(ctx, 'CANONICAL DUEL LOG HASH (FNV-1A)', 308, 66, `700 11px ${FONTS.sans}`, '#9ED5D4', 'left', 'top');
  drawText(ctx, `#${duel.logHash}`, 306, 132, `800 48px ${FONTS.mono}`, '#E8F7F6', 'left', 'alphabetic');
  drawLine(ctx, 648, 68, 648, 140, '#4B4035', 1.5);

  drawText(ctx, `${duel.bot1.name}  ${duel.bot1Total}  —  ${duel.bot2Total}  ${duel.bot2.name}`, 668, 68, `700 18px ${FONTS.serif}`, '#F4E7C8', 'left', 'top');
  const winnerLine = duel.winnerSide === 'draw'
    ? `DRAW · P1 ${duel.playing1.scoreA}-${duel.playing1.scoreB} · P2 ${duel.playing2.scoreB}-${duel.playing2.scoreA}`
    : `WINNER: ${duel.winnerBotName.toUpperCase()} · P1 ${duel.playing1.scoreA}-${duel.playing1.scoreB} · P2 ${duel.playing2.scoreB}-${duel.playing2.scoreA} · ${duel.totalTieBreaks} TIE-BREAKS`;
  drawText(ctx, winnerLine, 668, 95, `600 11.5px ${FONTS.mono}`, '#C9B99F', 'left', 'top');

  drawCanvasButton(ctx, hitMap, hoverPos, { x: 668, y: 115, w: 72, h: 26 }, { label: 'Seed -1', action: 'stepSeed', payload: -1, tone: 'dark', mono: true, fontSize: 11 });
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 746, y: 115, w: 72, h: 26 }, { label: 'Seed +1', action: 'stepSeed', payload: 1, tone: 'dark', mono: true, fontSize: 11 });
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 824, y: 115, w: 94, h: 26 }, { label: 'Next Seed', action: 'randomSeed', tone: 'brass', fontSize: 11 });
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 926, y: 115, w: 102, h: 26 }, { label: 'Export JSON', action: 'exportJson', tone: 'teal', fontSize: 11 });
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 1036, y: 115, w: 102, h: 26 }, { label: '◀ Prev (←)', action: 'stepBack', tone: 'dark', fontSize: 11 });
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 1144, y: 115, w: 102, h: 26 }, { label: 'Next (→) ▶', action: 'stepForward', tone: 'copper', fontSize: 11 });
}

function drawReplayTimelineScrubber(ctx, hitMap, stepper, duel, frame) {
  drawLedgerCard(ctx, 18, 160, 1244, 88, { fill: PALETTE.cardBg, stroke: PALETTE.border, radius: 8, shadow: false });
  const barX = 34, barY = 186, barW = 1212, barH = 44, total = duel.allOrders.length, slotW = barW / total;

  drawText(ctx, `PLAYING 1 (ORDERS 1-30 · Seat A: ${duel.bot1.name}, Seat B: ${duel.bot2.name})`, barX, 168, `700 11px ${FONTS.sans}`, PALETTE.tealDark, 'left', 'top');
  drawText(ctx, `PLAYING 2 SWAPPED (ORDERS 31-60 · Seat A: ${duel.bot2.name}, Seat B: ${duel.bot1.name})`, barX + barW * 0.5 + 10, 168, `700 11px ${FONTS.sans}`, PALETTE.copperDark, 'left', 'top');

  traceRoundedRect(ctx, barX, barY, barW, barH, 5); ctx.fillStyle = PALETTE.paperDeep; ctx.fill();

  ctx.save();
  ctx.setLineDash([4, 3]);
  drawLine(ctx, barX + barW * 0.5, barY - 18, barX + barW * 0.5, barY + barH + 12, PALETTE.ink, 2);
  ctx.setLineDash([]);

  for (let i = 0; i < total; i++) {
    const o = duel.allOrders[i], x = barX + i * slotW + 2, w = Math.max(4, slotW - 4);
    const hRatio = o.winnerSeat ? clampNumber(0.24 + (o.profit / 22) * 0.72, 0.24, 0.96) : 0.14;
    const bh = barH * hRatio, by = barY + barH - bh;
    const fill = o.winnerBotId === duel.bot1.id ? duel.bot1.color : o.winnerBotId === duel.bot2.id ? duel.bot2.color : '#B8AD99';

    ctx.fillStyle = fill; ctx.globalAlpha = i === stepper.cursor ? 1 : 0.82;
    ctx.fillRect(x, by, w, bh); ctx.globalAlpha = 1;
    if (o.outcomeType === 'tie_seat_a') drawCircle(ctx, x + w * 0.5, by - 4, 2.8, PALETTE.brass);
    if (i === stepper.cursor) { ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 2.4; ctx.strokeRect(x - 1.5, barY - 2, w + 3, barH + 4); }
  }
  ctx.restore();

  drawText(ctx, `Active: Playing ${frame.playingNumber} · Order ${frame.record.orderNumber}/30 (Global #${stepper.cursor + 1}/60) · Click or drag timeline to scrub`,
    barX, 233, `600 10.5px ${FONTS.mono}`, PALETTE.inkMuted, 'left', 'top');
  drawText(ctx, 'Gold dot = Seat A tie-break · Grey = unsold', barX + barW, 233, `600 10.5px ${FONTS.mono}`, PALETTE.inkMuted, 'right', 'top');
  if (hitMap) hitMap.add({ x: barX, y: barY - 4, w: barW, h: barH + 10 }, 'scrubTimeline', { x: barX, w: barW, total }, 'ew-resize');
}

function drawReplayOrderWhyPanel(ctx, frame, rec, detail) {
  const px = 18, py = 256, pw = 630, ph = 300;
  drawLedgerCard(ctx, px, py, pw, ph, {
    fill: PALETTE.cardBg, stroke: PALETTE.borderStrong, radius: 9, headerHeight: 30, headerFill: PALETTE.paperDeep,
    headerTitle: `ORDER ${rec.orderNumber} / 30 (PLAYING ${rec.playingNumber}) — DECISION & VALIDITY AUDIT`,
    headerRight: `SIZE ${rec.orderSize}u · COST ${rec.cost} · CEIL ${rec.priceCeiling}`,
  });

  const drawAuditCard = (x, y, w, h, side, bot, capBefore, capAfter, scoreAfter, isWinner) => {
    drawLedgerCard(ctx, x, y, w, h, { fill: isWinner ? bot.accent : PALETTE.cardAlt, stroke: isWinner ? bot.color : PALETTE.borderLight, radius: 7, shadow: false });
    drawBadgePill(ctx, x + 8, y + 8, side.seat === 'A' ? 98 : 54, 20, side.seat === 'A' ? 'SEAT A · TIES' : 'SEAT B', bot.color, '#FBF7EE');
    drawText(ctx, bot.name, x + (side.seat === 'A' ? 114 : 70), y + 18, `700 14px ${FONTS.serif}`, PALETTE.ink);
    drawText(ctx, side.submittedLabel, x + w - 10, y + 20, `800 24px ${FONTS.mono}`, side.valid ? bot.color : PALETTE.inkMuted, 'right');

    for (let i = 0; i < side.checks.length; i++) {
      const c = side.checks[i];
      drawText(ctx, `${c.ok ? '✓' : '✗'} ${c.label}`, x + 10, y + 46 + i * 17, `600 11px ${FONTS.mono}`, c.ok ? PALETTE.sage : PALETTE.crimson);
    }
    drawText(ctx, `Cap: ${capBefore}u -> ${capAfter}u   Score: ${scoreAfter}`, x + 10, y + h - 12, `700 10.5px ${FONTS.mono}`, PALETTE.inkSoft);
  };

  drawAuditCard(px + 12, py + 38, 296, 114, detail.sideA, frame.seatABot, rec.capABefore, rec.capAAfter, rec.scoreAAfter, rec.winnerSeat === 'A');
  drawAuditCard(px + 322, py + 38, 296, 114, detail.sideB, frame.seatBBot, rec.capBBefore, rec.capBAfter, rec.scoreBAfter, rec.winnerSeat === 'B');

  const whyBg = rec.outcomeType === 'tie_seat_a' ? PALETTE.brassLight
    : rec.winnerSeat === 'A' ? frame.seatABot.accent : rec.winnerSeat === 'B' ? frame.seatBBot.accent : PALETTE.paperDeep;
  drawLedgerCard(ctx, px + 12, py + 160, pw - 24, 82, { fill: whyBg, stroke: PALETTE.borderStrong, radius: 7, shadow: false });
  drawText(ctx, detail.verdictTitle, px + 24, py + 170, `800 12.5px ${FONTS.sans}`, PALETTE.ink, 'left', 'top');

  ctx.save();
  ctx.fillStyle = PALETTE.inkSoft; ctx.font = `600 12px ${FONTS.sans}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  drawWrappedText(ctx, detail.verdictDetail, px + 24, py + 190, pw - 48, 16, 3);
  ctx.restore();

  drawBidSpreadScale(ctx, px + 12, py + 248, pw - 24, 44, rec, frame.seatABot.color, frame.seatBBot.color);
}

function drawReplayProfitChart(ctx, duel, frame) {
  const cx = 664, cy = 256, cw = 598, ch = 300;
  drawLedgerCard(ctx, cx, cy, cw, ch, {
    fill: PALETTE.cardBg, stroke: PALETTE.borderStrong, radius: 9, headerHeight: 30, headerFill: PALETTE.paperDeep,
    headerTitle: 'CUMULATIVE PROFIT CURVE (P1 + P2 SWAPPED)',
    headerRight: `${duel.bot1.shortName} ${frame.bot1Combined} vs ${duel.bot2.shortName} ${frame.bot2Combined}`,
  });

  const series = computeProfitTimeline(duel);
  const plotX = cx + 48, plotY = cy + 48, plotW = cw - 72, plotH = ch - 90;
  const maxY = Math.ceil(series.maxScore / 20) * 20;
  const toX = (idx) => plotX + (plotW * idx) / Math.max(1, series.points.length - 1);
  const toY = (val) => plotY + plotH - (plotH * clampNumber(val, 0, maxY)) / Math.max(1, maxY);

  for (let i = 0; i <= 4; i++) {
    const val = Math.round((maxY * i) / 4), y = toY(val);
    drawLine(ctx, plotX, y, plotX + plotW, y, i === 0 ? PALETTE.borderStrong : PALETTE.paperRule, i === 0 ? 1.4 : 1);
    drawText(ctx, String(val), plotX - 8, y, `600 10px ${FONTS.mono}`, PALETTE.inkMuted, 'right');
  }

  const swapX = toX(29.5);
  ctx.save(); ctx.setLineDash([4, 3]); drawLine(ctx, swapX, plotY, swapX, plotY + plotH, PALETTE.brass, 1.5); ctx.setLineDash([]); ctx.restore();
  drawText(ctx, 'SEATS SWAPPED', swapX, plotY - 9, `700 9.5px ${FONTS.sans}`, PALETTE.brassDark, 'center');

  const drawCurve = (getter, color) => {
    ctx.beginPath();
    for (let i = 0; i < series.points.length; i++) {
      const px = toX(i), py = toY(getter(series.points[i]));
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = color; ctx.lineWidth = 2.8; ctx.stroke();
  };
  drawCurve((p) => p.bot1Cum, duel.bot1.color);
  drawCurve((p) => p.bot2Cum, duel.bot2.color);

  const curX = toX(frame.cursor), curPt = series.points[frame.cursor];
  drawLine(ctx, curX, plotY, curX, plotY + plotH, PALETTE.ink, 1.5);
  drawCircle(ctx, curX, toY(curPt.bot1Cum), 5.5, duel.bot1.color, '#FBF7EE', 2);
  drawCircle(ctx, curX, toY(curPt.bot2Cum), 5.5, duel.bot2.color, '#FBF7EE', 2);

  [0, 14, 29, 44, 59].forEach((idx) => {
    drawText(ctx, idx < 30 ? `P1·${idx + 1}` : `P2·${idx - 29}`, toX(idx), plotY + plotH + 6, `600 10px ${FONTS.mono}`, PALETTE.inkMuted, 'center', 'top');
  });

  ctx.fillStyle = duel.bot1.color; ctx.fillRect(plotX, cy + ch - 20, 14, 4);
  drawText(ctx, `${duel.bot1.name}: ${curPt.bot1Cum} (Final ${duel.bot1Total})`, plotX + 20, cy + ch - 18, `700 11px ${FONTS.sans}`, PALETTE.ink);
  ctx.fillStyle = duel.bot2.color; ctx.fillRect(plotX + 250, cy + ch - 20, 14, 4);
  drawText(ctx, `${duel.bot2.name}: ${curPt.bot2Cum} (Final ${duel.bot2Total})`, plotX + 270, cy + ch - 18, `700 11px ${FONTS.sans}`, PALETTE.ink);
}

function drawReplayOrderLedgerTable(ctx, hitMap, hoverPos, duel, frame) {
  const tx = 18, ty = 564, tw = 1244, th = 224;
  drawLedgerCard(ctx, tx, ty, tw, th, {
    fill: PALETTE.cardBg, stroke: PALETTE.border, radius: 9, headerHeight: 28, headerFill: PALETTE.paperDeep,
    headerTitle: 'ORDER-BY-ORDER AUDIT LEDGER (CLICK ANY ROW TO INSPECT)',
    headerRight: `SHOWING WINDOW AROUND ORDER #${frame.cursor + 1} OF 60`,
  });

  const cols = [
    ['PL·#', tx + 16, 'left'], ['SIZE', tx + 86, 'center'], ['COST', tx + 144, 'center'], ['CEIL', tx + 202, 'center'],
    ['SEAT A BID', tx + 266, 'left'], ['SEAT B BID', tx + 422, 'left'], ['WINNER', tx + 584, 'left'],
    ['PROFIT', tx + 710, 'center'], ['WHY / RULE EXPLANATION', tx + 762, 'left'],
  ];
  cols.forEach(([lbl, x, align]) => drawText(ctx, lbl, x, ty + 42, `700 10.5px ${FONTS.mono}`, PALETTE.inkMuted, align));
  drawLine(ctx, tx + 10, ty + 52, tx + tw - 10, ty + 52, PALETTE.borderLight, 1);

  const visibleRows = 7, rowH = 23;
  const startIdx = clampNumber(frame.cursor - 3, 0, Math.max(0, duel.allOrders.length - visibleRows));

  for (let r = 0; r < visibleRows; r++) {
    const idx = startIdx + r;
    if (idx >= duel.allOrders.length) break;
    const o = duel.allOrders[idx], ry = ty + 55 + r * rowH, midY = ry + rowH * 0.5 + 0.5;
    const isActive = idx === frame.cursor;
    const isHover = hoverPos && hoverPos.x >= tx + 8 && hoverPos.x <= tx + tw - 8 && hoverPos.y >= ry && hoverPos.y <= ry + rowH;

    if (isActive) {
      ctx.fillStyle = PALETTE.brassLight; ctx.fillRect(tx + 8, ry, tw - 16, rowH);
      ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 1.2; ctx.strokeRect(tx + 8.5, ry + 0.5, tw - 17, rowH - 1);
    } else if (isHover) { ctx.fillStyle = PALETTE.paperDeep; ctx.fillRect(tx + 8, ry, tw - 16, rowH); }
    else if (r % 2 === 1) { ctx.fillStyle = 'rgba(234, 224, 204, 0.35)'; ctx.fillRect(tx + 8, ry, tw - 16, rowH); }

    const fMono = `${isActive ? '800' : '600'} 11.5px ${FONTS.mono}`;
    drawText(ctx, `P${o.playingNumber}·${String(o.orderNumber).padStart(2, '0')}`, cols[0][1], midY, fMono, PALETTE.ink);
    drawText(ctx, `${o.orderSize}u`, cols[1][1], midY, fMono, PALETTE.ink, 'center');
    drawText(ctx, String(o.cost), cols[2][1], midY, fMono, PALETTE.ink, 'center');
    drawText(ctx, String(o.priceCeiling), cols[3][1], midY, fMono, PALETTE.ink, 'center');
    drawText(ctx, `${o.seatABotName.slice(0, 6)}: ${o.bidA.submitted === null ? 'PASS' : o.bidA.submitted}`, cols[4][1], midY, fMono, o.bidA.valid ? PALETTE.ink : PALETTE.inkMuted);
    drawText(ctx, `${o.seatBBotName.slice(0, 6)}: ${o.bidB.submitted === null ? 'PASS' : o.bidB.submitted}`, cols[5][1], midY, fMono, o.bidB.valid ? PALETTE.ink : PALETTE.inkMuted);
    drawText(ctx, o.winnerSeat ? `${o.winnerBotName} (${o.winnerSeat})` : 'Nobody', cols[6][1], midY, fMono, o.winnerSeat ? PALETTE.tealDark : PALETTE.inkMuted);
    drawText(ctx, o.profit > 0 ? `+${o.profit}` : '0', cols[7][1], midY, fMono, o.profit > 0 ? PALETTE.sage : PALETTE.inkMuted, 'center');
    ctx.font = `600 11px ${FONTS.sans}`;
    drawText(ctx, fitTextWithEllipsis(ctx, o.decisionLine, 482), cols[8][1], midY, `600 11px ${FONTS.sans}`, PALETTE.inkSoft);
    if (hitMap) hitMap.add({ x: tx + 8, y: ry, w: tw - 16, h: rowH }, 'seekOrder', idx, 'pointer');
  }
}

// ============================================================================
// SCREEN 3: LEADERBOARD — 6-Bot 30-Duel Round-Robin Standings & Matrix
// ============================================================================

export function renderLeaderboardScreen(ctx, appState, hitMap) {
  const { league, hoverPos, selectedMatrixCell, animTime } = appState;

  drawLedgerCard(ctx, 18, 56, 1244, 48, { fill: PALETTE.cardBg, stroke: PALETTE.borderStrong, radius: 8, shadow: false });
  drawText(ctx, `ROUND-ROBIN LEAGUE · ${league.bots.length} BOTS · ${league.duelCount} DUELS`, 32, 80, `700 16px ${FONTS.serif}`, PALETTE.ink);

  drawBadgePill(ctx, 616, 67, 206, 26, 'WIN 3 PTS · DRAW 1 PT · LOSS 0', PALETTE.brassLight, PALETTE.ink, PALETTE.brass);
  drawBadgePill(ctx, 834, 67, 126, 26, `LEAGUE #${league.aggregateHash}`, '#27211B', '#F4E7C8', PALETTE.brass, true);
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 970, y: 66, w: 30, h: 28 }, { label: '-', action: 'stepLeagueSeed', payload: -1, mono: true, fontSize: 14 });
  drawBadgePill(ctx, 1004, 66, 98, 28, `SEED ${league.leagueSeed}`, PALETTE.paperDeep, PALETTE.ink, PALETTE.border, true);
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 1106, y: 66, w: 30, h: 28 }, { label: '+', action: 'stepLeagueSeed', payload: 1, mono: true, fontSize: 14 });
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 1142, y: 66, w: 108, h: 28 }, { label: 'New Seed ↻', action: 'randomLeagueSeed', tone: 'teal', fontSize: 11.5 });

  drawStandingsTable(ctx, league);
  drawHeadToHeadMatrix(ctx, hitMap, hoverPos, league, selectedMatrixCell);
  drawLeagueChampionAndStats(ctx, hitMap, hoverPos, league, selectedMatrixCell, animTime);
}

function drawStandingsTable(ctx, league) {
  const tx = 18, ty = 112, tw = 1244, th = 280;
  drawLedgerCard(ctx, tx, ty, tw, th, {
    fill: PALETTE.cardBg, stroke: PALETTE.borderStrong, radius: 9, headerHeight: 30, headerFill: PALETTE.paperDeep,
    headerTitle: 'LEAGUE STANDINGS (SORTED BY LEAGUE POINTS, THEN AVERAGE DUEL SCORE)',
    headerRight: 'EACH BOT PLAYS 10 DUELS (600 ORDERS TOTAL)',
  });

  const cols = [
    ['RK', tx + 24, 'center'], ['BOT & STRATEGY', tx + 62, 'left'], ['PL', tx + 548, 'center'],
    ['W', tx + 602, 'center'], ['D', tx + 650, 'center'], ['L', tx + 698, 'center'],
    ['PTS', tx + 762, 'center'], ['AVG SCORE', tx + 852, 'center'], ['TOTAL PROFIT', tx + 954, 'center'],
    ['CAP UTIL', tx + 1054, 'center'], ['WIN RATE', tx + 1158, 'center'],
  ];
  cols.forEach(([lbl, x, align]) => drawText(ctx, lbl, x, ty + 44, `700 10.5px ${FONTS.mono}`, PALETTE.inkMuted, align));
  drawLine(ctx, tx + 12, ty + 56, tx + tw - 12, ty + 56, PALETTE.borderLight, 1);

  const rowH = 36;
  for (let i = 0; i < league.standings.length; i++) {
    const row = league.standings[i], ry = ty + 60 + i * rowH, midY = ry + rowH * 0.5;
    if (i === 0) { ctx.fillStyle = PALETTE.brassLight; ctx.fillRect(tx + 8, ry, tw - 16, rowH - 2); }
    else if (i % 2 === 1) { ctx.fillStyle = 'rgba(234, 224, 204, 0.38)'; ctx.fillRect(tx + 8, ry, tw - 16, rowH - 2); }

    drawBadgePill(ctx, tx + 12, midY - 11, 24, 22, String(row.rank), i === 0 ? PALETTE.brass : PALETTE.paperDeep, i === 0 ? '#FBF7EE' : PALETTE.ink, PALETTE.border, true);
    drawMiniMascotBadge(ctx, row.bot, tx + 62, midY, 14);
    drawText(ctx, row.bot.name, tx + 84, midY - 5, `700 14px ${FONTS.serif}`, PALETTE.ink);
    ctx.font = `600 11px ${FONTS.sans}`;
    drawText(ctx, fitTextWithEllipsis(ctx, row.bot.tagline, 430), tx + 84, midY + 10, `600 11px ${FONTS.sans}`, PALETTE.inkMuted);

    drawText(ctx, String(row.played), cols[2][1], midY, `700 13px ${FONTS.mono}`, PALETTE.inkSoft, 'center');
    drawText(ctx, String(row.wins), cols[3][1], midY, `700 13px ${FONTS.mono}`, PALETTE.tealDark, 'center');
    drawText(ctx, String(row.draws), cols[4][1], midY, `700 13px ${FONTS.mono}`, PALETTE.brassDark, 'center');
    drawText(ctx, String(row.losses), cols[5][1], midY, `700 13px ${FONTS.mono}`, PALETTE.copperDark, 'center');
    drawBadgePill(ctx, cols[6][1] - 22, midY - 12, 44, 24, String(row.leaguePoints), row.bot.color, '#FBF7EE', null, true);
    drawText(ctx, row.avgScore.toFixed(1), cols[7][1], midY, `800 13px ${FONTS.mono}`, PALETTE.ink, 'center');
    drawText(ctx, String(row.totalScore), cols[8][1], midY, `700 12.5px ${FONTS.mono}`, PALETTE.inkSoft, 'center');
    drawText(ctx, `${row.capUtilPct.toFixed(0)}%`, cols[9][1], midY, `700 12.5px ${FONTS.mono}`, PALETTE.inkSoft, 'center');

    const barX = tx + 1106, barW = 104;
    traceRoundedRect(ctx, barX, midY - 7, barW, 14, 7); ctx.fillStyle = PALETTE.paperDeep; ctx.fill();
    traceRoundedRect(ctx, barX, midY - 7, Math.max(6, barW * row.winRate), 14, 7); ctx.fillStyle = row.bot.color; ctx.fill();
    drawText(ctx, `${Math.round(row.winRate * 100)}%`, tx + tw - 16, midY, `700 10.5px ${FONTS.mono}`, PALETTE.ink, 'right');
  }
}

function drawHeadToHeadMatrix(ctx, hitMap, hoverPos, league, selectedCell) {
  const mx = 18, my = 402, mw = 774, mh = 386;
  drawLedgerCard(ctx, mx, my, mw, mh, {
    fill: PALETTE.cardBg, stroke: PALETTE.borderStrong, radius: 9, headerHeight: 30, headerFill: PALETTE.paperDeep,
    headerTitle: 'HEAD-TO-HEAD RESULTS MATRIX (ROW = BOT 1 / SEAT A IN P1)',
    headerRight: 'CLICK ANY MATCH CELL TO INSPECT IN REPLAY',
  });

  const bots = league.bots, n = bots.length, startX = mx + 122, startY = my + 70, cellW = 104, cellH = 49;
  for (let c = 0; c < n; c++) drawText(ctx, bots[c].shortName.toUpperCase(), startX + c * cellW + cellW * 0.5, my + 52, `800 11.5px ${FONTS.sans}`, bots[c].color, 'center');

  for (let r = 0; r < n; r++) {
    const ry = startY + r * cellH;
    drawMiniMascotBadge(ctx, bots[r], mx + 28, ry + cellH * 0.5, 13);
    drawText(ctx, bots[r].shortName, mx + 48, ry + cellH * 0.5, `700 12px ${FONTS.sans}`, PALETTE.ink);

    for (let c = 0; c < n; c++) {
      const rect = { x: startX + c * cellW + 3, y: ry + 3, w: cellW - 6, h: cellH - 6 };
      if (r === c) {
        traceRoundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 5); ctx.fillStyle = PALETTE.paperDeep; ctx.fill();
        drawText(ctx, '—', rect.x + rect.w * 0.5, rect.y + rect.h * 0.5, `700 11px ${FONTS.mono}`, PALETTE.inkFaint, 'center');
        continue;
      }
      const cell = league.matrix[r][c];
      const isHi = (selectedCell && selectedCell.row === r && selectedCell.col === c) ||
        (hoverPos && hoverPos.x >= rect.x && hoverPos.x <= rect.x + rect.w && hoverPos.y >= rect.y && hoverPos.y <= rect.y + rect.h);
      const isWin = cell.winnerSide === 'bot1', isLoss = cell.winnerSide === 'bot2';
      const bg = isWin ? PALETTE.tealLight : isLoss ? PALETTE.copperLight : PALETTE.brassLight;
      const border = isWin ? PALETTE.teal : isLoss ? PALETTE.copper : PALETTE.brass;
      const fg = isWin ? PALETTE.tealDark : isLoss ? PALETTE.copperDark : PALETTE.brassDark;

      traceRoundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 5);
      ctx.fillStyle = bg; ctx.fill();
      ctx.lineWidth = isHi ? 2.4 : 1.1; ctx.strokeStyle = isHi ? PALETTE.ink : border; ctx.stroke();

      drawText(ctx, `${cell.rowScore}-${cell.colScore}`, rect.x + rect.w * 0.5, rect.y + 16, `800 13.5px ${FONTS.mono}`, PALETTE.ink, 'center');
      drawText(ctx, isWin ? 'WIN' : isLoss ? 'LOSS' : 'DRAW', rect.x + rect.w * 0.5, rect.y + 32, `700 9.5px ${FONTS.sans}`, fg, 'center');
      if (hitMap) hitMap.add(rect, 'openMatrixDuel', { row: r, col: c }, 'pointer');
    }
  }
}

function drawLeagueChampionAndStats(ctx, hitMap, hoverPos, league, selectedCell, animTime) {
  const sx = 808, sy = 402, sw = 454, sh = 386;
  drawLedgerCard(ctx, sx, sy, sw, sh, {
    fill: PALETTE.cardBg, stroke: PALETTE.borderStrong, radius: 9, headerHeight: 30, headerFill: PALETTE.paperDeep,
    headerTitle: 'LEAGUE CHAMPION & DETERMINISTIC TELEMETRY', headerRight: `SEED ${league.leagueSeed}`,
  });

  const champ = league.summary.champion;
  if (champ) {
    drawLedgerCard(ctx, sx + 14, sy + 40, sw - 28, 128, { fill: champ.bot.accent, stroke: champ.bot.color, radius: 8, shadow: false });
    drawBotMascot(ctx, champ.bot.mascot, sx + 82, sy + 108, 1.02, 1, champ.bot.color, 'win', animTime);
    drawBadgePill(ctx, sx + 150, sy + 52, 126, 20, 'CHAMPION · #1', PALETTE.brass, '#FBF7EE');
    drawText(ctx, champ.bot.name, sx + 150, sy + 90, `700 24px ${FONTS.serif}`, PALETTE.ink);
    drawText(ctx, `${champ.leaguePoints} pts · ${champ.wins}W-${champ.draws}D-${champ.losses}L · Avg ${champ.avgScore.toFixed(1)}`, sx + 150, sy + 116, `700 12.5px ${FONTS.mono}`, PALETTE.inkSoft);
    ctx.save();
    ctx.fillStyle = PALETTE.inkMuted; ctx.font = `600 11px ${FONTS.sans}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    drawWrappedText(ctx, champ.bot.tagline, sx + 150, sy + 132, 276, 14, 2);
    ctx.restore();
  }

  const sum = league.summary;
  const kpis = [
    ['HIGHEST DUEL SCORE', `${sum.highestDuelScore.score} pts`, `${sum.highestDuelScore.botName} vs ${sum.highestDuelScore.oppName}`],
    ['DRAWS / TIE-BREAKS', `${sum.totalDraws} / ${sum.totalTieBreaks}`, 'Duel draws / Seat A order ties'],
    ['UNSOLD LOT RATE', `${sum.unsoldRatePct.toFixed(1)}%`, 'Orders with no valid bid'],
    ['AVG CAPACITY USED', `${sum.avgCapUtilPct.toFixed(1)}%`, 'Of 48 units per duel'],
  ];
  for (let i = 0; i < kpis.length; i++) {
    const kx = sx + 14 + (i % 2) * 218, ky = sy + 180 + Math.floor(i / 2) * 72;
    drawLedgerCard(ctx, kx, ky, 208, 62, { fill: PALETTE.cardAlt, stroke: PALETTE.borderLight, radius: 7, shadow: false });
    drawText(ctx, kpis[i][0], kx + 10, ky + 8, `700 9.5px ${FONTS.sans}`, PALETTE.inkMuted, 'left', 'top');
    drawText(ctx, kpis[i][1], kx + 10, ky + 23, `800 19px ${FONTS.mono}`, PALETTE.ink, 'left', 'top');
    ctx.font = `600 10px ${FONTS.sans}`;
    drawText(ctx, fitTextWithEllipsis(ctx, kpis[i][2], 188), kx + 10, ky + 45, `600 10px ${FONTS.sans}`, PALETTE.inkSoft, 'left', 'top');
  }

  const targetDuel = (selectedCell && league.matrix[selectedCell.row]?.[selectedCell.col]?.duel) || sum.highestDuelScore.duel;
  const btnLabel = targetDuel ? `Inspect ${targetDuel.bot1.shortName} vs ${targetDuel.bot2.shortName} (${targetDuel.bot1Total}-${targetDuel.bot2Total}) in Replay ↗` : 'Inspect Top Match in Replay ↗';
  drawCanvasButton(ctx, hitMap, hoverPos, { x: sx + 14, y: sy + 334, w: sw - 28, h: 38 }, { label: btnLabel, action: 'openLeagueDuel', payload: targetDuel, tone: 'teal', fontSize: 12 });
}

// ============================================================================
// SCREEN 4: VERSION COMPARISON (LEFT) + DEVELOPER PANEL (RIGHT)
// ============================================================================

export function renderCompareAndDevScreen(ctx, appState, hitMap) {
  drawVersionComparisonPanel(ctx, hitMap, appState.hoverPos, appState.comparison, appState.compareScrollOffset);
  drawDeveloperPanel(ctx, hitMap, appState.hoverPos, appState.duelForDev, appState.devStatusMessage, appState.devStatusOk);
}

function drawVersionComparisonPanel(ctx, hitMap, hoverPos, cmp, scrollOffset) {
  const px = 18, py = 56, pw = 716, ph = 732;
  drawLedgerCard(ctx, px, py, pw, ph, { fill: PALETTE.cardBg, stroke: PALETTE.borderStrong, radius: 9, headerHeight: 32, headerFill: '#27211B' });
  drawText(ctx, 'VERSION COMPARISON · TAKTIK v1 vs TAKTIK v2', px + 14, py + 16, `700 13px ${FONTS.sans}`, '#F4E7C8');
  drawText(ctx, `3 OPPS × 3 SEEDS (${cmp.seeds.join(', ')})`, px + pw - 14, py + 16, `700 11px ${FONTS.mono}`, '#C9B99F', 'right');

  // Parameter tuning strip
  drawLedgerCard(ctx, px + 12, py + 40, pw - 24, 72, { fill: PALETTE.cardAlt, stroke: PALETTE.borderLight, radius: 7, shadow: false });
  const v2p = cmp.config.v2Params;
  drawText(ctx, 'TUNE TAKTIK v2 PARAMETERS (LIVE RE-RUN)', px + 24, py + 48, `700 10px ${FONTS.sans}`, PALETTE.inkMuted, 'left', 'top');
  drawText(ctx, `v1 Baseline: Margin ${Math.round(cmp.config.v1Params.marginFactor * 100)}% · Reserve ${Math.round(cmp.config.v1Params.reserveBias * 100)}% · Harvest Off`,
    px + pw - 24, py + 48, `600 10.5px ${FONTS.mono}`, PALETTE.inkSoft, 'right', 'top');

  drawParamStepper(ctx, hitMap, hoverPos, px + 24, py + 68, 174, 'Margin', `${Math.round(v2p.marginFactor * 100)}%`, 'tweakV2Margin');
  drawParamStepper(ctx, hitMap, hoverPos, px + 210, py + 68, 174, 'Reserve', `${Math.round(v2p.reserveBias * 100)}%`, 'tweakV2Reserve');
  drawCanvasButton(ctx, hitMap, hoverPos, { x: px + 396, y: py + 68, w: 146, h: 30 }, { label: `Harvest: ${v2p.monopolyHarvest ? 'ON' : 'OFF'}`, action: 'toggleV2Harvest', tone: v2p.monopolyHarvest ? 'teal' : 'neutral', fontSize: 11.5 });
  drawCanvasButton(ctx, hitMap, hoverPos, { x: px + 554, y: py + 68, w: 72, h: 30 }, { label: 'Seed -1', action: 'stepCompareSeed', payload: -1, mono: true, fontSize: 10.5 });
  drawCanvasButton(ctx, hitMap, hoverPos, { x: px + 632, y: py + 68, w: 72, h: 30 }, { label: 'Seed +1', action: 'stepCompareSeed', payload: 1, tone: 'brass', mono: true, fontSize: 10.5 });

  // Score summary cards
  const ds = cmp.scoreDelta > 0 ? '+' : '';
  const dCol = cmp.scoreDelta > 0 ? PALETTE.tealDark : cmp.scoreDelta < 0 ? PALETTE.copperDark : PALETTE.ink;
  const dBg = cmp.scoreDelta > 0 ? PALETTE.tealLight : cmp.scoreDelta < 0 ? PALETTE.copperLight : PALETTE.paperDeep;
  const cards = [
    ['TAKTIK v1 TOTAL', `${cmp.v1TotalScore} pts`, `${cmp.v1Record.wins}W-${cmp.v1Record.draws}D-${cmp.v1Record.losses}L across 9 duels`, PALETTE.copperLight, PALETTE.copper, PALETTE.copperDark],
    ['TAKTIK v2 TOTAL', `${cmp.v2TotalScore} pts`, `${cmp.v2Record.wins}W-${cmp.v2Record.draws}D-${cmp.v2Record.losses}L across 9 duels`, PALETTE.tealLight, PALETTE.teal, PALETTE.tealDark],
    ['NET SCORE DELTA (v2 - v1)', `${ds}${cmp.scoreDelta} pts`, `${ds}${cmp.avgDeltaPerDuel.toFixed(1)}/duel · ${cmp.totalChangedOrders} changed orders`, dBg, dCol, dCol],
  ];
  cards.forEach(([title, val, sub, bg, border, fg], i) => {
    const cx = px + 12 + i * 234, cy = py + 120;
    drawLedgerCard(ctx, cx, cy, 224, 76, { fill: bg, stroke: border, radius: 7, shadow: false });
    drawText(ctx, title, cx + 10, cy + 9, `700 10px ${FONTS.sans}`, PALETTE.inkSoft, 'left', 'top');
    drawText(ctx, val, cx + 10, cy + 25, `800 24px ${FONTS.mono}`, fg, 'left', 'top');
    drawText(ctx, sub, cx + 10, cy + 55, `600 10.5px ${FONTS.sans}`, PALETTE.inkSoft, 'left', 'top');
  });

  // Per-opponent breakdown
  drawLedgerCard(ctx, px + 12, py + 206, pw - 24, 108, { fill: PALETTE.cardBg, stroke: PALETTE.borderLight, radius: 7, shadow: false });
  const oCols = [['OPPONENT (3 SEEDS)', px + 26, 'left'], ['v1 SCORE', px + 286, 'center'], ['v2 SCORE', px + 382, 'center'], ['DELTA', px + 476, 'center'], ['WINS v1->v2', px + 566, 'center'], ['DIFF LOTS', px + 662, 'center']];
  oCols.forEach(([lbl, x, align]) => drawText(ctx, lbl, x, py + 220, `700 10px ${FONTS.mono}`, PALETTE.inkMuted, align));
  drawLine(ctx, px + 20, py + 230, px + pw - 20, py + 230, PALETTE.borderLight, 1);

  for (let i = 0; i < cmp.perOpponent.length; i++) {
    const row = cmp.perOpponent[i], ry = py + 245 + i * 26;
    drawCircle(ctx, px + 30, ry, 5, row.opponent.color);
    drawText(ctx, `vs ${row.opponent.name}`, px + 42, ry, `700 12.5px ${FONTS.sans}`, PALETTE.ink);
    drawText(ctx, String(row.v1Score), oCols[1][1], ry, `700 12.5px ${FONTS.mono}`, PALETTE.copperDark, 'center');
    drawText(ctx, String(row.v2Score), oCols[2][1], ry, `700 12.5px ${FONTS.mono}`, PALETTE.tealDark, 'center');
    drawText(ctx, row.delta > 0 ? `+${row.delta}` : String(row.delta), oCols[3][1], ry, `800 12.5px ${FONTS.mono}`,
      row.delta > 0 ? PALETTE.sage : row.delta < 0 ? PALETTE.crimson : PALETTE.inkMuted, 'center');
    drawText(ctx, `${row.v1Wins}/3 -> ${row.v2Wins}/3`, oCols[4][1], ry, `600 12px ${FONTS.mono}`, PALETTE.inkSoft, 'center');
    drawText(ctx, String(row.changedOrders), oCols[5][1], ry, `600 12px ${FONTS.mono}`, PALETTE.inkSoft, 'center');
  }

  // Changed orders diff list
  const listY = py + 324, listH = ph - 336;
  drawLedgerCard(ctx, px + 12, listY, pw - 24, listH, {
    fill: PALETTE.cardBg, stroke: PALETTE.border, radius: 7, shadow: false, headerHeight: 28, headerFill: PALETTE.paperDeep,
    headerTitle: `CHANGED ORDERS (${cmp.totalChangedOrders} OF ${cmp.totalOrdersCompared}) — CLICK ROW TO REPLAY`,
  });

  const maxVisible = 13, maxOffset = Math.max(0, cmp.changedOrders.length - maxVisible);
  const clampedOffset = clampNumber(scrollOffset, 0, maxOffset);
  drawCanvasButton(ctx, hitMap, hoverPos, { x: px + pw - 90, y: listY + 3, w: 32, h: 22 }, { label: '▲', action: 'scrollCompareDiffs', payload: -4, disabled: clampedOffset <= 0, fontSize: 10 });
  drawCanvasButton(ctx, hitMap, hoverPos, { x: px + pw - 54, y: listY + 3, w: 32, h: 22 }, { label: '▼', action: 'scrollCompareDiffs', payload: 4, disabled: clampedOffset >= maxOffset, fontSize: 10 });

  const dCols = [['OPP / SEED', px + 22, 'left'], ['PL·#', px + 148, 'center'], ['LOT', px + 210, 'center'], ['v1 BID -> WIN', px + 272, 'left'], ['v2 BID -> WIN', px + 440, 'left'], ['SWING', px + 664, 'right']];
  dCols.forEach(([lbl, x, align]) => drawText(ctx, lbl, x, listY + 42, `700 10px ${FONTS.mono}`, PALETTE.inkMuted, align));
  drawLine(ctx, px + 20, listY + 52, px + pw - 20, listY + 52, PALETTE.borderLight, 1);

  const rowH = 25;
  for (let r = 0; r < maxVisible; r++) {
    const idx = clampedOffset + r;
    if (idx >= cmp.changedOrders.length) break;
    const d = cmp.changedOrders[idx], ry = listY + 56 + r * rowH, midY = ry + rowH * 0.5;
    const isHover = hoverPos && hoverPos.x >= px + 18 && hoverPos.x <= px + pw - 18 && hoverPos.y >= ry && hoverPos.y <= ry + rowH;
    if (isHover) { ctx.fillStyle = PALETTE.brassLight; ctx.fillRect(px + 18, ry, pw - 36, rowH); }
    else if (r % 2 === 1) { ctx.fillStyle = 'rgba(234, 224, 204, 0.34)'; ctx.fillRect(px + 18, ry, pw - 36, rowH); }

    const fm = `600 11px ${FONTS.mono}`;
    drawText(ctx, `${d.opponentName.slice(0, 6)} · ${d.seed}`, dCols[0][1], midY, fm, PALETTE.ink);
    drawText(ctx, `P${d.playingNumber}·${String(d.orderNumber).padStart(2, '0')}`, dCols[1][1], midY, fm, PALETTE.inkSoft, 'center');
    drawText(ctx, `${d.orderSize}u/${d.priceCeiling}`, dCols[2][1], midY, fm, PALETTE.inkSoft, 'center');
    drawText(ctx, `${d.v1Bid} -> ${d.v1WinnerLabel}${d.v1Won ? ` (+${d.v1Profit})` : ''}`, dCols[3][1], midY, fm, d.v1Won ? PALETTE.copperDark : PALETTE.inkMuted);
    drawText(ctx, `${d.v2Bid} -> ${d.v2WinnerLabel}${d.v2Won ? ` (+${d.v2Profit})` : ''}`, dCols[4][1], midY, fm, d.v2Won ? PALETTE.tealDark : PALETTE.inkMuted);
    drawText(ctx, `${d.netSwing > 0 ? '+' : ''}${d.netSwing} pts`, dCols[5][1], midY, `800 11.5px ${FONTS.mono}`,
      d.netSwing > 0 ? PALETTE.sage : d.netSwing < 0 ? PALETTE.crimson : PALETTE.inkMuted, 'right');

    if (hitMap) hitMap.add({ x: px + 18, y: ry, w: pw - 36, h: rowH }, 'inspectComparisonDiff', d, 'pointer');
  }
}

function drawParamStepper(ctx, hitMap, hoverPos, x, y, w, label, valText, actionName) {
  traceRoundedRect(ctx, x, y, w, 30, 6);
  ctx.fillStyle = PALETTE.cardBg; ctx.fill(); ctx.lineWidth = 1.1; ctx.strokeStyle = PALETTE.border; ctx.stroke();
  drawText(ctx, label, x + 8, y + 15, `700 10px ${FONTS.sans}`, PALETTE.inkMuted);
  drawText(ctx, valText, x + w * 0.54, y + 15.5, `800 12px ${FONTS.mono}`, PALETTE.ink, 'center');
  drawCanvasButton(ctx, hitMap, hoverPos, { x: x + w - 54, y: y + 3, w: 24, h: 24 }, { label: '-', action: actionName, payload: -1, mono: true, fontSize: 13 });
  drawCanvasButton(ctx, hitMap, hoverPos, { x: x + w - 27, y: y + 3, w: 24, h: 24 }, { label: '+', action: actionName, payload: 1, mono: true, fontSize: 13 });
}

function drawDeveloperPanel(ctx, hitMap, hoverPos, duel, statusMsg, statusOk) {
  const dx = 748, dy = 56, dw = 514, dh = 732;
  drawLedgerCard(ctx, dx, dy, dw, dh, { fill: PALETTE.cardBg, stroke: PALETTE.borderStrong, radius: 9, headerHeight: 32, headerFill: '#1D4D4E' });
  drawText(ctx, 'DEVELOPER PANEL · BOT API & DUEL LOG JSON', dx + 14, dy + 16, `700 13px ${FONTS.sans}`, '#E8F7F6');
  drawText(ctx, 'SEEDED JS', dx + dw - 14, dy + 16, `700 10.5px ${FONTS.mono}`, '#B7E1E0', 'right');

  // Section A: Bot Interface Contract
  drawLedgerCard(ctx, dx + 12, dy + 40, dw - 24, 246, { fill: '#26221E', stroke: PALETTE.borderStrong, radius: 7, shadow: false });
  drawText(ctx, 'BOT INTERFACE CONTRACT (game/src/bot-interface.js)', dx + 24, dy + 50, `700 11px ${FONTS.sans}`, PALETTE.brassLight, 'left', 'top');
  const docLines = formatBotInterfaceDocLines();
  for (let i = 0; i < docLines.length; i++) {
    const col = i === 0 ? '#9DE0DF' : i === docLines.length - 1 ? '#F4D19B' : '#EAE0CC';
    drawText(ctx, docLines[i], dx + 24, dy + 72 + i * 17, `600 11.5px ${FONTS.mono}`, col, 'left', 'top');
  }
  drawLine(ctx, dx + 22, dy + 226, dx + dw - 22, dy + 226, '#473D34', 1);
  drawText(ctx, 'Example: const cost = 3 * s.orderSize;', dx + 24, dy + 234, `700 10.5px ${FONTS.mono}`, '#9ED5D4', 'left', 'top');
  drawText(ctx, 'if (s.myCapacity < s.orderSize || s.priceCeiling <= cost) return null;', dx + 24, dy + 250, `700 10.5px ${FONTS.mono}`, '#D9CBB4', 'left', 'top');
  drawText(ctx, 'return cost + Math.max(1, Math.round((s.priceCeiling - cost) * 0.5));', dx + 24, dy + 266, `700 10.5px ${FONTS.mono}`, '#D9CBB4', 'left', 'top');

  // Section B: Duel Log JSON Export / Import / Verify
  const jy = dy + 298, jh = dh - 310;
  drawLedgerCard(ctx, dx + 12, jy, dw - 24, jh, {
    fill: PALETTE.cardAlt, stroke: PALETTE.border, radius: 7, shadow: false, headerHeight: 28, headerFill: PALETTE.paperDeep,
    headerTitle: 'CANONICAL DUEL LOG JSON (EXPORT / IMPORT / VERIFY)', headerRight: duel ? `#${duel.logHash}` : '',
  });

  const btnY = jy + 36;
  drawCanvasButton(ctx, hitMap, hoverPos, { x: dx + 22, y: btnY, w: 114, h: 30 }, { label: 'Export JSON', action: 'exportJson', tone: 'teal', fontSize: 11.5 });
  drawCanvasButton(ctx, hitMap, hoverPos, { x: dx + 142, y: btnY, w: 108, h: 30 }, { label: 'Copy JSON', action: 'copyJson', tone: 'brass', fontSize: 11.5 });
  drawCanvasButton(ctx, hitMap, hoverPos, { x: dx + 256, y: btnY, w: 116, h: 30 }, { label: 'Import File…', action: 'importJsonFile', tone: 'copper', fontSize: 11.5 });
  drawCanvasButton(ctx, hitMap, hoverPos, { x: dx + 378, y: btnY, w: 114, h: 30 }, { label: 'Verify Hash', action: 'verifyDeterminism', tone: 'dark', fontSize: 11.5 });

  drawCanvasButton(ctx, hitMap, hoverPos, { x: dx + 22, y: btnY + 36, w: 228, h: 26 }, { label: 'Round-Trip Parse & Load in Replay', action: 'importCurrentJsonBuffer', fontSize: 11 });
  drawText(ctx, 'Tip: Press Ctrl+V to paste any duel JSON', dx + dw - 24, btnY + 49, `600 10.5px ${FONTS.sans}`, PALETTE.inkMuted, 'right');

  const boxX = dx + 22, boxY = btnY + 70, boxW = dw - 44, boxH = 242;
  drawLedgerCard(ctx, boxX, boxY, boxW, boxH, { fill: '#231F1B', stroke: PALETTE.borderStrong, radius: 6, shadow: false });
  const snippetLines = formatDuelLogSnippet(duel, 16);
  ctx.font = `600 10.8px ${FONTS.mono}`;
  for (let i = 0; i < snippetLines.length; i++) {
    const line = snippetLines[i];
    const col = line.includes('"logHash"') || line.includes('"seed"') ? '#9DE0DF' : line.includes('//') ? '#B6A78E' : '#EFE5D1';
    drawText(ctx, fitTextWithEllipsis(ctx, line, boxW - 20), boxX + 10, boxY + 10 + i * 16.5, `600 10.8px ${FONTS.mono}`, col, 'left', 'top');
  }

  const stY = boxY + boxH + 10;
  drawLedgerCard(ctx, boxX, stY, boxW, 34, { fill: statusOk ? PALETTE.sageLight : PALETTE.crimsonLight, stroke: statusOk ? PALETTE.sage : PALETTE.crimson, radius: 6, shadow: false });
  ctx.font = `700 11px ${FONTS.mono}`;
  drawText(ctx, fitTextWithEllipsis(ctx, statusMsg || 'VALID SCHEMA · DETERMINISTIC HASH VERIFIED', boxW - 20), boxX + 10, stY + 17, `700 11px ${FONTS.mono}`, statusOk ? PALETTE.sage : PALETTE.crimson);
}
