// Canvas 2D warm paper/ink + teal/copper auction-house UI primitives,
// procedural parchment grain pattern, analog brass dial gauges, and hit-test registry.

import { PALETTE, FONTS, clampNumber } from './config-palette-rules.js';
import { createSeededRng } from './seeded-prng-hash.js';

let cachedPaperPattern = null;

/**
 * Create a lightweight deterministic parchment fiber grain pattern (offscreen canvas).
 */
export function getPaperGrainPattern(ctx) {
  if (cachedPaperPattern) return cachedPaperPattern;
  if (typeof document === 'undefined') return null;

  const tile = document.createElement('canvas');
  tile.width = 128;
  tile.height = 128;
  const tctx = tile.getContext('2d');
  tctx.fillStyle = PALETTE.paperBg;
  tctx.fillRect(0, 0, 128, 128);

  const rng = createSeededRng(88421);
  for (let i = 0; i < 320; i++) {
    const x = rng.nextInt(128), y = rng.nextInt(128);
    tctx.fillStyle = rng.nextFloat() < 0.55 ? 'rgba(90, 72, 52, 0.035)' : 'rgba(255, 250, 240, 0.09)';
    tctx.fillRect(x, y, rng.nextRange(1, 3), 1);
  }
  tctx.strokeStyle = 'rgba(130, 110, 84, 0.045)';
  tctx.lineWidth = 1;
  for (let i = 0; i < 24; i++) {
    const x = rng.nextInt(128), y = rng.nextInt(128);
    tctx.beginPath();
    tctx.moveTo(x, y);
    tctx.lineTo(x + rng.nextRange(-6, 6), y + rng.nextRange(-3, 3));
    tctx.stroke();
  }
  cachedPaperPattern = ctx.createPattern(tile, 'repeat');
  return cachedPaperPattern;
}

/**
 * Compact typography helper to avoid repetitive font/align/fill boilerplate.
 */
export function drawText(ctx, text, x, y, font, color, align = 'left', baseline = 'middle') {
  ctx.fillStyle = color;
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(String(text), x, y);
}

/**
 * Compact filled/stroked circle primitive.
 */
export function drawCircle(ctx, cx, cy, r, fill, stroke = null, lw = 1.5) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

/**
 * Compact line primitive.
 */
export function drawLine(ctx, x1, y1, x2, y2, stroke, lw = 1) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.stroke();
}

/**
 * Create a hit-testing map rebuilt each frame during canvas rendering.
 */
export function createUiHitMap() {
  const regions = [];
  return {
    clear() { regions.length = 0; },
    add(rect, action, payload = null, cursor = 'pointer') {
      regions.push({ x: rect.x, y: rect.y, w: rect.w, h: rect.h, action, payload, cursor });
    },
    hitTest(px, py) {
      for (let i = regions.length - 1; i >= 0; i--) {
        const r = regions[i];
        if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return r;
      }
      return null;
    },
  };
}

/**
 * Draw a rounded rectangle path.
 */
export function traceRoundedRect(ctx, x, y, w, h, radius = 6) {
  const r = Math.min(radius, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Draw the full parchment canvas backdrop with faint archival ledger lines.
 */
export function drawParchmentBackdrop(ctx, width, height) {
  const pat = getPaperGrainPattern(ctx);
  ctx.fillStyle = pat || PALETTE.paperBg;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(142, 125, 103, 0.11)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = 76; y < height; y += 32) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }
  ctx.stroke();

  const grad = ctx.createRadialGradient(width * 0.5, height * 0.45, width * 0.3, width * 0.5, height * 0.5, width * 0.72);
  grad.addColorStop(0, 'rgba(255, 252, 244, 0)');
  grad.addColorStop(1, 'rgba(104, 82, 56, 0.08)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}

/**
 * Draw an archival auction-house ledger card with optional double inner rule and soft drop shadow.
 */
export function drawLedgerCard(ctx, x, y, w, h, options = {}) {
  const {
    fill = PALETTE.cardBg, stroke = PALETTE.border, radius = 8,
    doubleRule = false, shadow = true, headerHeight = 0,
    headerFill = PALETTE.paperDeep, headerTitle = '', headerRight = '',
  } = options;

  if (shadow) {
    ctx.save();
    ctx.fillStyle = PALETTE.shadow;
    traceRoundedRect(ctx, x + 2, y + 3, w, h, radius);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  traceRoundedRect(ctx, x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();

  if (headerHeight > 0) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = headerFill;
    ctx.fillRect(x, y, w, headerHeight);
    drawLine(ctx, x, y + headerHeight + 0.5, x + w, y + headerHeight + 0.5, PALETTE.borderLight, 1);
    ctx.restore();
  }

  ctx.lineWidth = 1.5;
  ctx.strokeStyle = stroke;
  traceRoundedRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, radius);
  ctx.stroke();

  if (doubleRule) {
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = 'rgba(142, 125, 103, 0.45)';
    traceRoundedRect(ctx, x + 4.5, y + 4.5, w - 9, h - 9, Math.max(2, radius - 3));
    ctx.stroke();
  }

  if (headerHeight > 0 && headerTitle) {
    const midY = y + headerHeight * 0.5 + 0.5;
    drawText(ctx, headerTitle, x + 12, midY, `700 12px ${FONTS.sans}`, PALETTE.ink, 'left');
    if (headerRight) drawText(ctx, headerRight, x + w - 12, midY, `600 11px ${FONTS.mono}`, PALETTE.inkMuted, 'right');
  }
  ctx.restore();
}

/**
 * Draw a crisp custom canvas button and register its hit region.
 */
export function drawCanvasButton(ctx, hitMap, hoverPos, rect, config) {
  const {
    label = '', action, payload = null, active = false, tone = 'neutral',
    disabled = false, fontSize = 12, mono = false, radius = 6,
  } = config;

  const isHover = !disabled && hoverPos &&
    hoverPos.x >= rect.x && hoverPos.x <= rect.x + rect.w &&
    hoverPos.y >= rect.y && hoverPos.y <= rect.y + rect.h;

  let fill = PALETTE.cardBg, stroke = PALETTE.border, textColor = PALETTE.ink;
  if (tone === 'teal') {
    fill = active ? PALETTE.tealDark : isHover ? PALETTE.tealMid : PALETTE.teal;
    stroke = PALETTE.tealDark; textColor = '#FBF7EE';
  } else if (tone === 'copper') {
    fill = active ? PALETTE.copperDark : isHover ? PALETTE.copperMid : PALETTE.copper;
    stroke = PALETTE.copperDark; textColor = '#FBF7EE';
  } else if (tone === 'brass') {
    fill = active ? PALETTE.brassDark : isHover ? '#C99634' : PALETTE.brass;
    stroke = PALETTE.brassDark; textColor = '#FBF7EE';
  } else if (tone === 'dark') {
    fill = active ? '#1A1612' : isHover ? '#3D352E' : PALETTE.cardDark;
    stroke = '#1A1612'; textColor = '#F4EDE0';
  } else {
    fill = active ? PALETTE.brassLight : isHover ? '#F3E7CE' : PALETTE.cardBg;
    stroke = active ? PALETTE.brassDark : isHover ? PALETTE.borderStrong : PALETTE.border;
  }

  if (disabled) { fill = PALETTE.paperDeep; stroke = PALETTE.borderLight; textColor = PALETTE.inkFaint; }

  ctx.save();
  traceRoundedRect(ctx, rect.x, rect.y, rect.w, rect.h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = active ? 1.8 : 1.2;
  ctx.strokeStyle = stroke;
  ctx.stroke();

  drawText(
    ctx, label, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5 + 0.5,
    `700 ${fontSize}px ${mono ? FONTS.mono : FONTS.sans}`, textColor, 'center',
  );
  ctx.restore();

  if (!disabled && hitMap && action) hitMap.add(rect, action, payload, 'pointer');
}

/**
 * Draw a compact badge pill.
 */
export function drawBadgePill(ctx, x, y, w, h, text, bg, fg, borderColor = null, mono = false) {
  ctx.save();
  traceRoundedRect(ctx, x, y, w, h, h * 0.45);
  ctx.fillStyle = bg;
  ctx.fill();
  if (borderColor) { ctx.lineWidth = 1; ctx.strokeStyle = borderColor; ctx.stroke(); }
  drawText(ctx, text, x + w * 0.5, y + h * 0.5 + 0.5, `700 11px ${mono ? FONTS.mono : FONTS.sans}`, fg, 'center');
  ctx.restore();
}

/**
 * Truncate text cleanly with an ellipsis so it never overflows a column or box.
 */
export function fitTextWithEllipsis(ctx, text, maxWidth) {
  const str = String(text ?? '');
  if (ctx.measureText(str).width <= maxWidth) return str;
  let lo = 0, hi = str.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(str.slice(0, mid) + '…').width <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return str.slice(0, Math.max(0, lo)) + '…';
}

/**
 * Draw a word-wrapped block of text inside a bounding width and return the final y.
 */
export function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 4) {
  const words = String(text || '').split(/\s+/);
  let line = '', lineCount = 0, curY = y;
  for (let i = 0; i < words.length; i++) {
    const candidate = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(candidate).width > maxWidth && line) {
      lineCount++;
      if (lineCount >= maxLines) {
        ctx.fillText(fitTextWithEllipsis(ctx, candidate, maxWidth), x, curY);
        return curY + lineHeight;
      }
      ctx.fillText(line, x, curY);
      curY += lineHeight;
      line = words[i];
    } else {
      line = candidate;
    }
  }
  if (line) { ctx.fillText(line, x, curY); curY += lineHeight; }
  return curY;
}

/**
 * Draw one brass-rimmed round analog dial gauge (bottom row of 6 gauges on Arena).
 */
export function drawAnalogDialGauge(ctx, cx, cy, radius, config) {
  const {
    label = '', sublabel = '', value = 0, min = 0, max = 24,
    displayValue = String(value), accentColor = PALETTE.teal, ticks = 6,
  } = config;

  const startAngle = Math.PI * 0.78, endAngle = Math.PI * 2.22, sweep = endAngle - startAngle;
  const ratio = clampNumber((value - min) / Math.max(0.0001, max - min), 0, 1);
  const needleAngle = startAngle + sweep * ratio;

  ctx.save();
  drawCircle(ctx, cx + 1.5, cy + 3, radius + 2, PALETTE.shadow);

  const bezelGrad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
  bezelGrad.addColorStop(0, '#D4B06A');
  bezelGrad.addColorStop(0.5, '#9F742C');
  bezelGrad.addColorStop(1, '#6C4B16');
  drawCircle(ctx, cx, cy, radius, bezelGrad);
  drawCircle(ctx, cx, cy, radius - 5, PALETTE.cardBg, PALETTE.border, 1);

  const arcR = radius - 13;
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx, cy, arcR, startAngle, endAngle); ctx.strokeStyle = PALETTE.paperDeep; ctx.stroke();
  if (ratio > 0.005) {
    ctx.beginPath(); ctx.arc(cx, cy, arcR, startAngle, needleAngle); ctx.strokeStyle = accentColor; ctx.stroke();
  }

  for (let i = 0; i <= ticks; i++) {
    const a = startAngle + (sweep * i) / ticks;
    drawLine(ctx, cx + Math.cos(a) * (radius - 20), cy + Math.sin(a) * (radius - 20),
      cx + Math.cos(a) * (radius - 15), cy + Math.sin(a) * (radius - 15), PALETTE.inkMuted, 1.2);
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(needleAngle);
  ctx.beginPath();
  ctx.moveTo(-6, -2.2); ctx.lineTo(radius - 20, 0); ctx.lineTo(-6, 2.2); ctx.closePath();
  ctx.fillStyle = PALETTE.ink; ctx.fill();
  ctx.restore();

  drawCircle(ctx, cx, cy, 4.5, PALETTE.brass, PALETTE.ink, 1);
  drawText(ctx, displayValue, cx, cy + radius * 0.40, `800 16.5px ${FONTS.mono}`, PALETTE.ink, 'center');
  if (sublabel) drawText(ctx, sublabel, cx, cy + radius * 0.66, `600 9px ${FONTS.sans}`, PALETTE.inkMuted, 'center');
  drawText(ctx, label.toUpperCase(), cx, cy - radius * 0.30, `700 8.5px ${FONTS.sans}`, PALETTE.inkSoft, 'center');
  ctx.restore();
}

/**
 * Draw the shared Top Navigation Bar across all 4 screens.
 */
export function drawTopNavigationBar(ctx, hitMap, hoverPos, state) {
  const { width, activeScreen, seed, logHash, muted, tabs } = state;
  ctx.save();
  ctx.fillStyle = '#27211B'; ctx.fillRect(0, 0, width, 48);
  ctx.fillStyle = PALETTE.brass; ctx.fillRect(0, 45.5, width, 2.5);

  drawCircle(ctx, 26, 23, 13, PALETTE.brass, '#F4E7C8', 1.5);
  ctx.save();
  ctx.translate(26, 23); ctx.rotate(-0.5);
  ctx.fillStyle = '#27211B'; ctx.fillRect(-7, -5, 14, 5.5); ctx.fillRect(-1.5, 0, 3, 9);
  ctx.restore();

  drawText(ctx, 'BOTARENA', 46, 19, `700 18px ${FONTS.serif}`, '#FBF7EE');
  drawText(ctx, 'SEALED-BID LOGISTICS EXCHANGE', 46, 35, `600 10px ${FONTS.sans}`, '#C9B99F');

  let tabX = 278;
  for (let i = 0; i < tabs.length; i++) {
    const tab = tabs[i], tabW = i === 3 ? 156 : 124;
    const isActive = activeScreen === tab.id;
    const rect = { x: tabX, y: 8, w: tabW, h: 31 };
    const isHover = hoverPos && hoverPos.x >= rect.x && hoverPos.x <= rect.x + rect.w && hoverPos.y >= rect.y && hoverPos.y <= rect.y + rect.h;

    traceRoundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 6);
    ctx.fillStyle = isActive ? PALETTE.paperBg : isHover ? '#3E352C' : '#322B24';
    ctx.fill();
    ctx.lineWidth = isActive ? 1.5 : 1;
    ctx.strokeStyle = isActive ? PALETTE.brass : '#51463B';
    ctx.stroke();

    drawText(ctx, tab.label, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5 + 0.5,
      `700 12px ${FONTS.sans}`, isActive ? PALETTE.ink : '#E8DEC9', 'center');
    if (hitMap) hitMap.add(rect, 'switchScreen', tab.id, 'pointer');
    tabX += tabW + 8;
  }

  drawBadgePill(ctx, 846, 11, 108, 25, `SEED ${seed}`, '#3A3229', '#F4E7C8', '#6B5C49', true);
  drawBadgePill(ctx, 962, 11, 118, 25, `#${logHash}`, '#1D4D4E', '#DCF2F1', '#3B8A8B', true);
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 1088, y: 10, w: 84, h: 27 }, { label: 'R · Rerun', action: 'rerunSeed', tone: 'dark', fontSize: 11 });
  drawCanvasButton(ctx, hitMap, hoverPos, { x: 1180, y: 10, w: 84, h: 27 }, { label: muted ? 'M · Muted' : 'M · Sound', action: 'toggleMute', tone: muted ? 'dark' : 'brass', fontSize: 11 });
  ctx.restore();
}
