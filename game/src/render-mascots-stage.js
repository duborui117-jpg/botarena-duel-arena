// Illustrated vector mascots for all 6 built-in bots (hare-bot, fox-bot, owl-bot,
// dice-bot, hawk-bot, tortoise-bot) plus the Arena central auction floor stage:
// glass liquid capacity tanks, raised brass bid paddles, delivery conveyor belt with
// stacked wooden crates, and visual bid-spread scale bar.

import { DUEL_RULES, PALETTE, FONTS, clampNumber } from './config-palette-rules.js';
import { traceRoundedRect, drawText, drawCircle, drawLine } from './canvas-ui-kit.js';

/**
 * Draw an illustrated BotArena mascot centered at (cx, cy).
 * facing: +1 looks right (Seat A), -1 looks left (Seat B).
 */
export function drawBotMascot(ctx, mascotKind, cx, cy, scale = 1, facing = 1, color = PALETTE.teal, mood = 'idle', animTime = 0) {
  ctx.save();
  const bob = Math.sin(animTime * 2.8 + (facing > 0 ? 0 : 1.7)) * (mood === 'win' ? 4.5 : 2.0);
  const tilt = mood === 'win' ? Math.sin(animTime * 6) * 0.04 : mood === 'pass' ? -0.05 : 0;

  ctx.translate(cx, cy + bob);
  ctx.scale(scale * facing, scale);
  ctx.rotate(tilt);

  ctx.beginPath();
  ctx.ellipse(0, 56, 40, 9, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(34, 28, 22, 0.16)';
  ctx.fill();

  if (mood === 'win') {
    drawCircle(ctx, 0, 0, 58, 'rgba(182, 132, 42, 0.14)');
    ctx.setLineDash([5, 4]);
    drawCircle(ctx, 0, 0, 58, null, PALETTE.brass, 1.5);
    ctx.setLineDash([]);
  }

  const drawers = { hare: drawHareBot, fox: drawFoxBot, owl: drawOwlBot, dice: drawDiceBot, hawk: drawHawkBot, tortoise: drawTortoiseBot };
  (drawers[mascotKind] || drawOwlBot)(ctx, color, mood);
  ctx.restore();
}

function drawHareBot(ctx, color, mood) {
  ctx.lineWidth = 2.4; ctx.strokeStyle = PALETTE.ink;
  // Back & front aerodynamic ears
  ctx.beginPath(); ctx.moveTo(-8, -26); ctx.quadraticCurveTo(-30, -68, -20, -76); ctx.quadraticCurveTo(-4, -74, 4, -30); ctx.closePath();
  ctx.fillStyle = '#EBD8C0'; ctx.fill(); ctx.stroke();

  ctx.beginPath(); ctx.moveTo(4, -26); ctx.quadraticCurveTo(-12, -74, 2, -80); ctx.quadraticCurveTo(18, -74, 14, -28); ctx.closePath();
  ctx.fillStyle = color; ctx.fill(); ctx.stroke();
  drawLine(ctx, 5, -36, 4, -66, '#F7E1D6', 3);

  // Runner chassis + chest plate + lightning emblem
  traceRoundedRect(ctx, -26, 6, 52, 44, 16); ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = PALETTE.ink; ctx.stroke();
  traceRoundedRect(ctx, -14, 14, 30, 26, 8); ctx.fillStyle = '#FBF7EE'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = PALETTE.borderStrong; ctx.stroke();

  ctx.fillStyle = PALETTE.brass;
  ctx.beginPath(); ctx.moveTo(3, 18); ctx.lineTo(-4, 28); ctx.lineTo(2, 28); ctx.lineTo(-2, 37); ctx.lineTo(8, 25); ctx.lineTo(2, 25); ctx.closePath(); ctx.fill();

  // Flowing brass scarf
  ctx.beginPath(); ctx.moveTo(-22, 10); ctx.quadraticCurveTo(-42, 14, -46, 26); ctx.lineTo(-36, 30); ctx.quadraticCurveTo(-30, 22, -18, 18); ctx.closePath();
  ctx.fillStyle = PALETTE.brass; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = PALETTE.ink; ctx.stroke();

  // Head + aviator speed goggles + snout
  ctx.beginPath(); ctx.ellipse(2, -12, 27, 23, 0, 0, Math.PI * 2); ctx.fillStyle = '#F3E5D0'; ctx.fill(); ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = PALETTE.brass; ctx.fillRect(-24, -22, 50, 7);
  drawCircle(ctx, 12, -16, 10, '#314954', PALETTE.brass, 2.5);
  drawCircle(ctx, 15, -19, 3, '#E6F7F7');
  drawCircle(ctx, 24, -7, 4, color);

  ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 2; ctx.beginPath();
  if (mood === 'pass') { ctx.moveTo(10, 0); ctx.lineTo(22, 0); } else { ctx.arc(14, -2, 6, 0.15, Math.PI * 0.78); }
  ctx.stroke();

  drawCircle(ctx, -12, 52, 7, '#3B3128');
  drawCircle(ctx, 14, 52, 7, '#3B3128');
}

function drawFoxBot(ctx, color, mood) {
  ctx.lineWidth = 2.3; ctx.strokeStyle = PALETTE.ink;
  // Fox tail
  ctx.beginPath(); ctx.moveTo(-22, 34); ctx.quadraticCurveTo(-54, 24, -46, -2); ctx.quadraticCurveTo(-30, 8, -22, 22); ctx.closePath();
  ctx.fillStyle = color; ctx.fill(); ctx.stroke();
  drawCircle(ctx, -45, 0, 7, '#FBF7EE');

  // Waistcoat & cream ledger vest + bow tie
  traceRoundedRect(ctx, -26, 8, 52, 43, 12); ctx.fillStyle = color; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-12, 10); ctx.lineTo(14, 10); ctx.lineTo(10, 48); ctx.lineTo(-10, 48); ctx.closePath();
  ctx.fillStyle = '#FBF7EE'; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = PALETTE.borderStrong; ctx.stroke();

  ctx.fillStyle = PALETTE.copper;
  ctx.beginPath(); ctx.moveTo(2, 14); ctx.lineTo(-8, 10); ctx.lineTo(-8, 18); ctx.closePath();
  ctx.moveTo(2, 14); ctx.lineTo(12, 10); ctx.lineTo(12, 18); ctx.closePath(); ctx.fill();
  ctx.lineWidth = 1.2; ctx.strokeStyle = PALETTE.ink; ctx.stroke();

  // Pointed ears
  ctx.fillStyle = color; ctx.lineWidth = 2.3;
  ctx.beginPath(); ctx.moveTo(-20, -24); ctx.lineTo(-26, -56); ctx.lineTo(-4, -34); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, -32); ctx.lineTo(22, -56); ctx.lineTo(24, -22); ctx.closePath(); ctx.fill(); ctx.stroke();

  // Angular fox head + cream muzzle
  ctx.beginPath(); ctx.moveTo(-26, -16); ctx.quadraticCurveTo(-18, -36, 4, -34); ctx.quadraticCurveTo(28, -30, 34, -8); ctx.lineTo(14, 8); ctx.lineTo(-18, 6); ctx.closePath();
  ctx.fillStyle = color; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-14, -4); ctx.quadraticCurveTo(6, -10, 32, -8); ctx.lineTo(14, 8); ctx.lineTo(-16, 6); ctx.closePath();
  ctx.fillStyle = '#FBF7EE'; ctx.fill();

  drawCircle(ctx, 32, -8, 4, PALETTE.ink);
  drawCircle(ctx, 11, -16, 7.5, '#DCECEB', PALETTE.brass, 2.4);
  drawCircle(ctx, 12, -16, 3.2, PALETTE.ink);
  ctx.beginPath(); ctx.moveTo(5, -10); ctx.quadraticCurveTo(-6, 4, -10, 14); ctx.lineWidth = 1.2; ctx.strokeStyle = PALETTE.brass; ctx.stroke();

  ctx.beginPath(); ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 1.8;
  if (mood === 'pass') { ctx.moveTo(8, 1); ctx.lineTo(19, 1); } else { ctx.moveTo(8, 0); ctx.quadraticCurveTo(16, 5, 22, -1); }
  ctx.stroke();
}

function drawOwlBot(ctx, color, mood) {
  ctx.lineWidth = 2.3; ctx.strokeStyle = PALETTE.ink;
  ctx.beginPath(); ctx.ellipse(0, 16, 31, 35, 0, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(-22, 20, 12, 24, 0.18, 0, Math.PI * 2); ctx.fillStyle = '#253854'; ctx.fill(); ctx.stroke();

  // Clockwork brass gear chest
  drawCircle(ctx, 4, 24, 16, '#F4E7C8', PALETTE.brassDark, 1.8);
  ctx.save(); ctx.translate(4, 24); ctx.fillStyle = PALETTE.brass;
  for (let i = 0; i < 8; i++) { const a = (Math.PI * 2 * i) / 8; ctx.fillRect(Math.cos(a) * 9 - 2, Math.sin(a) * 9 - 2, 4, 4); }
  drawCircle(ctx, 0, 0, 7, PALETTE.brass); drawCircle(ctx, 0, 0, 3, PALETTE.ink); ctx.restore();

  // Owl head & ear tufts
  ctx.beginPath(); ctx.ellipse(2, -18, 28, 22, 0, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 2.3; ctx.strokeStyle = PALETTE.ink; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-20, -32); ctx.lineTo(-30, -48); ctx.lineTo(-8, -38); ctx.closePath();
  ctx.moveTo(10, -37); ctx.lineTo(28, -48); ctx.lineTo(24, -28); ctx.closePath();
  ctx.fillStyle = PALETTE.brass; ctx.fill(); ctx.stroke();

  // Twin brass spectacles
  [[-4, -18, 9.5], [16, -18, 10]].forEach(([ex, ey, r]) => {
    drawCircle(ctx, ex, ey, r, '#FBF7EE', PALETTE.brass, 2.4);
    drawCircle(ctx, ex + 1.5, ey, r * 0.44, PALETTE.ink);
    drawCircle(ctx, ex + 3, ey - 2, 1.8, '#FFFFFF');
  });

  ctx.beginPath(); ctx.moveTo(5, -13); ctx.lineTo(13, -7); ctx.lineTo(5, -3); ctx.closePath();
  ctx.fillStyle = PALETTE.brass; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = PALETTE.ink; ctx.stroke();

  drawLine(ctx, -10, 48, -10, 55, PALETTE.brassDark, 3);
  drawLine(ctx, 10, 48, 10, 55, PALETTE.brassDark, 3);
  if (mood === 'win') drawCircle(ctx, 2, -45, 4, PALETTE.brass);
}

function drawDiceBot(ctx, color, mood) {
  ctx.lineWidth = 2.3; ctx.strokeStyle = PALETTE.ink;
  ctx.beginPath(); ctx.moveTo(0, -42); ctx.lineTo(-5, -52); ctx.lineTo(6, -58); ctx.lineTo(0, -66); ctx.stroke();
  drawCircle(ctx, 0, -68, 5, PALETTE.copper, PALETTE.ink, 2);

  traceRoundedRect(ctx, -24, 6, 48, 42, 10); ctx.fillStyle = color; ctx.fill(); ctx.stroke();
  traceRoundedRect(ctx, -15, 16, 30, 18, 4); ctx.fillStyle = '#27211B'; ctx.fill();
  drawText(ctx, 'PRNG', 0, 25, `700 10px ${FONTS.mono}`, '#F4E7C8', 'center');

  traceRoundedRect(ctx, -26, -42, 52, 46, 10); ctx.fillStyle = '#FBF7EE'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = PALETTE.ink; ctx.stroke();
  ctx.fillStyle = color; ctx.fillRect(-25, -41, 8, 8); ctx.fillRect(17, -41, 8, 8);

  drawCircle(ctx, -9, -25, 4.6, PALETTE.ink); drawCircle(ctx, 11, -25, 4.6, PALETTE.ink); drawCircle(ctx, 1, -15, 3.2, color);
  if (mood === 'pass') { drawCircle(ctx, -6, -6, 3, PALETTE.inkMuted); drawCircle(ctx, 8, -6, 3, PALETTE.inkMuted); }
  else { drawCircle(ctx, -9, -7, 3.4, PALETTE.copper); drawCircle(ctx, 1, -5, 3.4, PALETTE.copper); drawCircle(ctx, 11, -7, 3.4, PALETTE.copper); }

  ctx.fillStyle = '#4A3E32'; ctx.fillRect(-16, 48, 9, 8); ctx.fillRect(7, 48, 9, 8);
}

function drawHawkBot(ctx, color, mood) {
  ctx.lineWidth = 2.3; ctx.strokeStyle = PALETTE.ink;
  ctx.beginPath(); ctx.moveTo(-24, 6); ctx.lineTo(24, 6); ctx.lineTo(18, 50); ctx.lineTo(-28, 50); ctx.closePath();
  ctx.fillStyle = color; ctx.fill(); ctx.stroke();

  drawCircle(ctx, 2, 26, 11, '#FBF7EE', PALETTE.brass, 1.8);
  drawLine(ctx, 2, 17, 2, 35, color, 1.4); drawLine(ctx, -7, 26, 11, 26, color, 1.4);

  ctx.fillStyle = color; ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-6, -34); ctx.lineTo(-34, -46); ctx.lineTo(-18, -26); ctx.lineTo(-32, -24); ctx.lineTo(-16, -12); ctx.closePath();
  ctx.fill(); ctx.stroke();

  ctx.beginPath(); ctx.ellipse(2, -16, 23, 20, 0, 0, Math.PI * 2); ctx.fillStyle = '#F2E5EC'; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(20, -20); ctx.quadraticCurveTo(39, -18, 35, -3); ctx.lineTo(20, -7); ctx.closePath();
  ctx.fillStyle = PALETTE.brass; ctx.fill(); ctx.stroke();

  traceRoundedRect(ctx, 2, -25, 19, 13, 4); ctx.fillStyle = '#2B2420'; ctx.fill();
  drawCircle(ctx, 17, -18.5, 6.5, mood === 'win' ? '#58B6B7' : '#C35A32', PALETTE.brass, 2);
  drawCircle(ctx, 19, -20.5, 2, '#FFFFFF');
}

function drawTortoiseBot(ctx, color, mood) {
  ctx.lineWidth = 2.4; ctx.strokeStyle = PALETTE.ink;
  ctx.beginPath(); ctx.arc(-4, 24, 38, Math.PI, 0); ctx.lineTo(34, 44); ctx.lineTo(-42, 44); ctx.closePath();
  ctx.fillStyle = color; ctx.fill(); ctx.stroke();

  drawLine(ctx, -26, 12, 18, 12, 'rgba(34,28,22,0.35)', 1.6);
  drawLine(ctx, -18, 12, -24, 38, 'rgba(34,28,22,0.35)', 1.6);
  drawLine(ctx, 8, 12, 14, 38, 'rgba(34,28,22,0.35)', 1.6);

  traceRoundedRect(ctx, -38, 36, 72, 10, 4); ctx.fillStyle = PALETTE.brass; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = PALETTE.ink; ctx.stroke();

  ctx.beginPath(); ctx.ellipse(24, -6, 20, 17, 0, 0, Math.PI * 2); ctx.fillStyle = '#D9DFC8'; ctx.fill(); ctx.lineWidth = 2.3; ctx.stroke();
  ctx.beginPath(); ctx.arc(24, -10, 20, Math.PI * 1.05, Math.PI * 1.98); ctx.fillStyle = color; ctx.fill(); ctx.stroke();

  traceRoundedRect(ctx, 18, -11, 20, 8, 3); ctx.fillStyle = '#27211B'; ctx.fill();
  ctx.fillStyle = mood === 'win' ? '#F4E7C8' : '#A9C89A'; ctx.fillRect(26, -9, 8, 4);

  ctx.fillStyle = '#3B3128';
  traceRoundedRect(ctx, -30, 46, 18, 10, 4); ctx.fill();
  traceRoundedRect(ctx, 8, 46, 18, 10, 4); ctx.fill();
}

/**
 * Draw a compact circular mascot avatar badge (used in Leaderboard & selectors).
 */
export function drawMiniMascotBadge(ctx, bot, cx, cy, radius = 16) {
  ctx.save();
  drawCircle(ctx, cx, cy, radius, bot.accent || PALETTE.paperDeep, bot.color || PALETTE.ink, 1.8);
  ctx.beginPath(); ctx.arc(cx, cy, radius - 1.5, 0, Math.PI * 2); ctx.clip();
  drawBotMascot(ctx, bot.mascot, cx, cy + 4, radius / 46, 1, bot.color, 'idle', 0);
  ctx.restore();
}

/**
 * Draw a vertical glass liquid capacity tank (0..24 units) with tick marks, meniscus & spend highlight.
 */
export function drawCapacityLiquidTank(ctx, x, y, w, h, capBefore, capAfter, color, label, animProgress = 1) {
  const maxCap = DUEL_RULES.startingCapacity;
  const displayedCap = capBefore + (capAfter - capBefore) * clampNumber(animProgress, 0, 1);
  const fillRatio = clampNumber(displayedCap / maxCap, 0, 1);
  const spent = Math.max(0, capBefore - capAfter);

  ctx.save();
  ctx.fillStyle = PALETTE.brass; ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 1.6;
  traceRoundedRect(ctx, x - 4, y - 8, w + 8, 11, 4); ctx.fill(); ctx.stroke();
  traceRoundedRect(ctx, x - 4, y + h - 3, w + 8, 11, 4); ctx.fill(); ctx.stroke();

  traceRoundedRect(ctx, x, y, w, h, 8); ctx.fillStyle = '#F2EBE0'; ctx.fill();

  ctx.save();
  traceRoundedRect(ctx, x + 2, y + 2, w - 4, h - 4, 6); ctx.clip();
  const liquidH = (h - 4) * fillRatio;
  const liquidTop = y + h - 2 - liquidH;

  ctx.fillStyle = color; ctx.globalAlpha = 0.85;
  ctx.fillRect(x + 2, liquidTop, w - 4, liquidH + 2);
  ctx.globalAlpha = 1;

  if (spent > 0) {
    const beforeTop = y + h - 2 - (h - 4) * clampNumber(capBefore / maxCap, 0, 1);
    ctx.fillStyle = 'rgba(182, 132, 42, 0.30)';
    ctx.fillRect(x + 2, beforeTop, w - 4, Math.max(0, liquidTop - beforeTop));
  }
  if (fillRatio > 0.02) { ctx.fillStyle = 'rgba(255, 252, 245, 0.55)'; ctx.fillRect(x + 3, liquidTop, w - 6, 3.5); }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)'; ctx.fillRect(x + 6, y + 4, 6, h - 8);
  ctx.restore();

  for (let u = 4; u < maxCap; u += 4) {
    const ty = y + h - 2 - ((h - 4) * u) / maxCap;
    drawLine(ctx, x + w - 10, ty, x + w - 2, ty, 'rgba(34, 28, 22, 0.45)', 1);
  }

  traceRoundedRect(ctx, x, y, w, h, 8); ctx.lineWidth = 1.8; ctx.strokeStyle = PALETTE.borderStrong; ctx.stroke();
  drawText(ctx, `${capAfter}/${maxCap}u`, x + w * 0.5, y + h + 13, `800 14px ${FONTS.mono}`, PALETTE.ink, 'center', 'top');
  drawText(ctx, spent > 0 ? `-${spent}u spent` : label, x + w * 0.5, y + h + 30, `700 10px ${FONTS.sans}`,
    spent > 0 ? PALETTE.copperDark : PALETTE.inkMuted, 'center', 'top');
  ctx.restore();
}

/**
 * Draw a raised brass-handled auction bid paddle displaying a bot's bid or PASS/INVALID.
 */
export function drawBidPaddle(ctx, cx, cy, bidInfo, isWinner, isTieBreak, botColor, revealProgress = 1) {
  ctx.save();
  const pop = 0.85 + 0.15 * clampNumber(revealProgress * 1.4, 0, 1);
  const lift = (1 - clampNumber(revealProgress * 1.3, 0, 1)) * 18;
  ctx.translate(cx, cy + lift); ctx.scale(pop, pop);

  traceRoundedRect(ctx, -6, 24, 12, 34, 5); ctx.fillStyle = PALETTE.woodDark; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = PALETTE.ink; ctx.stroke();

  const pw = 88, ph = 64;
  traceRoundedRect(ctx, -pw * 0.5, -ph * 0.5 - 6, pw, ph, 14);
  ctx.fillStyle = isWinner ? PALETTE.brassLight : bidInfo.status === 'pass' ? PALETTE.paperDeep : PALETTE.cardBg;
  ctx.fill();
  ctx.lineWidth = isWinner ? 3 : 2;
  ctx.strokeStyle = isWinner ? PALETTE.brass : bidInfo.valid ? botColor : PALETTE.border;
  ctx.stroke();

  traceRoundedRect(ctx, -pw * 0.5 + 4, -ph * 0.5 - 2, pw - 8, ph - 8, 10);
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(142, 125, 103, 0.45)'; ctx.stroke();

  if (bidInfo.status === 'pass') {
    drawText(ctx, 'PASS', 0, -10, `800 18px ${FONTS.sans}`, PALETTE.inkMuted, 'center');
  } else if (bidInfo.status === 'invalid' || bidInfo.status === 'error') {
    drawText(ctx, bidInfo.submitted === null ? 'ERR' : String(bidInfo.submitted), 0, -14, `800 17px ${FONTS.mono}`, PALETTE.crimson, 'center');
    drawText(ctx, 'INVALID', 0, 4, `700 9px ${FONTS.sans}`, PALETTE.crimson, 'center');
  } else {
    drawText(ctx, String(bidInfo.submitted), 0, -12, `800 30px ${FONTS.mono}`, isWinner ? PALETTE.ink : botColor, 'center');
  }

  const tagText = isWinner ? (isTieBreak ? 'TIE · SEAT A' : 'WINNER') : bidInfo.valid ? 'VALID BID' : bidInfo.status === 'pass' ? 'NO BID' : 'REJECTED';
  const tagBg = isWinner ? botColor : bidInfo.valid ? PALETTE.paperDeep : PALETTE.crimsonLight;
  const tagFg = isWinner ? '#FBF7EE' : bidInfo.valid ? PALETTE.inkSoft : PALETTE.crimson;
  traceRoundedRect(ctx, -36, 7, 72, 15, 7); ctx.fillStyle = tagBg; ctx.fill();
  drawText(ctx, tagText, 0, 14.5, `700 9.5px ${FONTS.sans}`, tagFg, 'center');
  ctx.restore();
}

/**
 * Draw the central delivery conveyor belt with wooden crates representing orderSize (1-5 units).
 */
export function drawDeliveryConveyorAndCrates(ctx, x, y, w, h, record, animTime = 0, revealProgress = 1) {
  ctx.save();
  const beltY = y + h - 34, beltH = 26;

  ctx.fillStyle = '#4A3E32';
  ctx.fillRect(x + 28, beltY + beltH - 2, 10, 14);
  ctx.fillRect(x + w - 38, beltY + beltH - 2, 10, 14);

  traceRoundedRect(ctx, x, beltY, w, beltH, 13);
  ctx.fillStyle = PALETTE.beltBase; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = PALETTE.ink; ctx.stroke();

  ctx.save();
  traceRoundedRect(ctx, x + 12, beltY + 3, w - 24, beltH - 6, 8); ctx.clip();
  const shift = (animTime * 28) % 24;
  ctx.fillStyle = PALETTE.beltSlat;
  for (let sx = x - 24 + shift; sx < x + w + 24; sx += 24) ctx.fillRect(sx, beltY + 3, 10, beltH - 6);
  ctx.restore();

  [x + 15, x + w * 0.5, x + w - 15].forEach((rx) => {
    drawCircle(ctx, rx, beltY + beltH * 0.5, 9, PALETTE.brass, PALETTE.ink, 1.8);
    drawCircle(ctx, rx, beltY + beltH * 0.5, 3, PALETTE.ink);
  });

  const slideOffset =
    record.winnerSeat === 'A' ? -28 * clampNumber((revealProgress - 0.35) * 1.6, 0, 1)
    : record.winnerSeat === 'B' ? 28 * clampNumber((revealProgress - 0.35) * 1.6, 0, 1) : 0;

  const crateSize = 36, gap = 5, n = record.orderSize;
  const bottomCount = n <= 3 ? n : 3, topCount = n > 3 ? n - 3 : 0;

  const drawWoodenCrate = (cx, cy, idx) => {
    ctx.save(); ctx.translate(cx + slideOffset, cy);
    ctx.fillStyle = 'rgba(34, 28, 22, 0.22)'; ctx.fillRect(-16, 15, crateSize, 5);
    traceRoundedRect(ctx, -18, -18, crateSize, crateSize, 4);
    ctx.fillStyle = PALETTE.woodLight; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = PALETTE.woodDark; ctx.stroke();
    ctx.fillStyle = PALETTE.woodMid; ctx.fillRect(-13, -13, 26, 26);
    drawLine(ctx, -13, 13, 13, -13, PALETTE.woodDark, 1.6);
    ctx.fillStyle = PALETTE.brass;
    ctx.fillRect(-18, -18, 5, 5); ctx.fillRect(13, -18, 5, 5); ctx.fillRect(-18, 13, 5, 5); ctx.fillRect(13, 13, 5, 5);
    drawText(ctx, `#${idx + 1}`, 0, 0.5, `800 10px ${FONTS.mono}`, '#27211B', 'center');
    ctx.restore();
  };

  const centerX = x + w * 0.5;
  const bottomStartX = centerX - (bottomCount * crateSize + (bottomCount - 1) * gap) * 0.5 + 18;
  const bottomY = beltY - 16;
  for (let i = 0; i < bottomCount; i++) drawWoodenCrate(bottomStartX + i * (crateSize + gap), bottomY, i);
  if (topCount > 0) {
    const topStartX = centerX - (topCount * crateSize + (topCount - 1) * gap) * 0.5 + 18;
    for (let i = 0; i < topCount; i++) drawWoodenCrate(topStartX + i * (crateSize + gap), bottomY - 38, bottomCount + i);
  }

  const beltLabel = record.winnerSeat === 'A' ? '<<< DISPATCH TO SEAT A'
    : record.winnerSeat === 'B' ? 'DISPATCH TO SEAT B >>>' : 'LOT UNSOLD · NO VALID BID';
  drawText(ctx, beltLabel, centerX, beltY + beltH * 0.5 + 0.5, `700 9.5px ${FONTS.mono}`,
    record.winnerSeat ? '#F4E7C8' : '#D5C7B1', 'center');
  ctx.restore();
}

/**
 * Draw the horizontal Bid Spread Scale (0..28) showing Cost floor, Valid Bid Band,
 * Ceiling cap, and both bots' bid pins.
 */
export function drawBidSpreadScale(ctx, x, y, w, h, record, colorA, colorB) {
  ctx.save();
  const maxVal = DUEL_RULES.maxPriceCeiling;
  const toX = (v) => x + 12 + ((w - 24) * clampNumber(v, 0, maxVal)) / maxVal;
  const barY = y + h * 0.56, barH = 10;

  traceRoundedRect(ctx, x + 12, barY - 5, w - 24, barH, 5); ctx.fillStyle = PALETTE.paperDeep; ctx.fill();
  const costX = toX(record.cost), ceilX = toX(record.priceCeiling);
  traceRoundedRect(ctx, x + 12, barY - 5, Math.max(4, costX - (x + 12)), barH, 5);
  ctx.fillStyle = 'rgba(168, 56, 56, 0.24)'; ctx.fill();

  if (record.feasible) {
    const minValidX = toX(record.cost + 1);
    ctx.fillStyle = 'rgba(60, 110, 78, 0.30)';
    ctx.fillRect(minValidX, barY - 5, Math.max(2, ceilX - minValidX), barH);
  }

  traceRoundedRect(ctx, x + 12, barY - 5, w - 24, barH, 5); ctx.lineWidth = 1.2; ctx.strokeStyle = PALETTE.border; ctx.stroke();
  drawLine(ctx, costX, barY - 9, costX, barY + 9, PALETTE.crimson, 2);
  drawLine(ctx, ceilX, barY - 9, ceilX, barY + 9, PALETTE.sage, 2);

  drawText(ctx, `Cost ${record.cost}`, costX, barY + 11, `700 9.5px ${FONTS.mono}`, PALETTE.crimson, 'center', 'top');
  const ceilLabelX = Math.min(x + w - 28, Math.abs(ceilX - costX) < 42 ? ceilX + 26 : ceilX);
  drawText(ctx, `Ceil ${record.priceCeiling}`, ceilLabelX, barY + 11, `700 9.5px ${FONTS.mono}`, PALETTE.sage, 'center', 'top');

  const drawPin = (bid, color, seatLabel, offsetY) => {
    if (bid.submitted === null || typeof bid.submitted !== 'number') return;
    const px = toX(bid.submitted);
    drawLine(ctx, px, barY - 6, px, barY - 14 - offsetY, color, 2);
    drawCircle(ctx, px, barY - 17 - offsetY, 9, color);
    drawText(ctx, seatLabel, px, barY - 16.5 - offsetY, `800 9px ${FONTS.mono}`, '#FBF7EE', 'center');
  };

  const sameBid = record.bidA.submitted !== null && record.bidA.submitted === record.bidB.submitted;
  drawPin(record.bidA, colorA, 'A', 0);
  drawPin(record.bidB, colorB, 'B', sameBid ? 16 : 0);
  ctx.restore();
}
