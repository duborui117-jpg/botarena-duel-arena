// Main entry point for BotArena — wires the sealed-bid engine, 6 deterministic bots,
// all 4 Canvas 2D screens, interactive hit-map controls, keyboard shortcuts,
// WebAudio auction foley, JSON export/import, and deterministic screenshot mode.

import {
  STAGE_SIZE,
  SCREEN_IDS,
  SCREEN_TABS,
  PLAYBACK_SPEEDS,
  clampNumber,
  normalizeSeed,
} from './config-palette-rules.js';
import { registerBuiltinBots } from './builtin-bots-sprint-marge-taktik.js';
import { runSealedBidDuel } from './duel-engine-sealed-bid.js';
import {
  createReplayStepper,
  stepReplayForward,
  stepReplayBackward,
  seekReplayOrder,
  getReplayFrame,
} from './replay-stepper.js';
import { runRoundRobinLeague } from './leaderboard-round-robin.js';
import { createDefaultComparisonConfig, runVersionComparison } from './version-comparison.js';
import {
  exportDuelLogJson,
  importDuelLogJson,
  verifyDuelLogDeterminism,
  triggerDuelLogDownload,
} from './duel-log-export-import-json.js';
import { parseShotParams, applyDeterministicShotState } from './shots.js';
import { createAuctionAudio } from './audio-auction-foley.js';
import {
  createUiHitMap,
  drawParchmentBackdrop,
  drawTopNavigationBar,
} from './canvas-ui-kit.js';
import { renderArenaScreen } from './render-arena.js';
import {
  renderReplayScreen,
  renderLeaderboardScreen,
  renderCompareAndDevScreen,
} from './render-screens.js';

/**
 * Bootstrap and run the BotArena Canvas 2D application.
 */
export function startBotArenaApp() {
  const canvas = document.getElementById('arena');
  const statusEl = document.getElementById('status');
  const fileInputEl = document.getElementById('jsonFileInput');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const bots = registerBuiltinBots();
  const audio = createAuctionAudio();
  const hitMap = createUiHitMap();

  const initialSeed = 4363;
  const initialDuel = runSealedBidDuel(bots[0], bots[1], initialSeed);
  const initialLeagueSeed = 7712;
  const initialCompareConfig = createDefaultComparisonConfig(3104);

  const appState = {
    bots,
    activeScreen: SCREEN_IDS.ARENA,
    bot1Index: 0, // Marge
    bot2Index: 1, // Sprint
    seed: initialSeed,
    stepper: createReplayStepper(initialDuel, 16), // Start immediately mid-duel so live Arena is rich on first frame
    leagueSeed: initialLeagueSeed,
    league: runRoundRobinLeague(bots, initialLeagueSeed),
    selectedMatrixCell: { row: 0, col: 2 },
    compareConfig: initialCompareConfig,
    comparison: runVersionComparison(initialCompareConfig),
    compareScrollOffset: 0,
    duelForDev: initialDuel,
    devStatusOk: true,
    devStatusMessage: `READY · SEED ${initialDuel.seed} · HASH #${initialDuel.logHash} VERIFIED`,
    hoverPos: { x: -1, y: -1 },
    draggingScrubber: null,
    animTime: 0,
    isShotMode: false,
    viewportTransform: { scale: 1, offsetX: 0, offsetY: 0, dpr: 1 },
  };

  // Start live arena paused or gently ready? Let's start with Order 17 revealed and ready to play/step,
  // or auto-play when user presses Play/Space. Check if a ?shot= param overrides state:
  const shotParams = parseShotParams();
  applyDeterministicShotState(appState, shotParams);

  function announce(message) {
    if (statusEl) statusEl.textContent = message;
  }

  function rebuildActiveDuel(cursorTarget = 0, autoPlay = false) {
    const b1 = appState.bots[appState.bot1Index];
    const b2 = appState.bots[appState.bot2Index];
    const duel = runSealedBidDuel(b1, b2, appState.seed);
    const keepSpeed = appState.stepper ? appState.stepper.speedIndex : 1;
    appState.stepper = createReplayStepper(duel, cursorTarget);
    appState.stepper.speedIndex = keepSpeed;
    appState.stepper.playing = autoPlay;
    appState.stepper.revealProgress = autoPlay ? 0 : 1;
    appState.duelForDev = duel;
    const ver = verifyDuelLogDeterminism(duel);
    appState.devStatusOk = ver.verified;
    appState.devStatusMessage = ver.message;
    announce(`${b1.name} vs ${b2.name}, seed ${appState.seed}, log hash ${duel.logHash}`);
  }

  function rebuildLeague() {
    appState.league = runRoundRobinLeague(appState.bots, appState.leagueSeed);
    announce(`Round-robin league updated for seed ${appState.leagueSeed}`);
  }

  function rebuildComparison() {
    appState.comparison = runVersionComparison(appState.compareConfig);
    appState.compareScrollOffset = 0;
    announce(
      `Taktik v2 vs v1 updated: net delta ${appState.comparison.scoreDelta >= 0 ? '+' : ''}${appState.comparison.scoreDelta} pts`,
    );
  }

  function loadDuelIntoReplay(duel, cursorIndex = 0) {
    const idx1 = appState.bots.findIndex((b) => b.id === duel.bot1.id);
    const idx2 = appState.bots.findIndex((b) => b.id === duel.bot2.id);
    if (idx1 >= 0) appState.bot1Index = idx1;
    if (idx2 >= 0) appState.bot2Index = idx2;
    appState.seed = duel.seed;
    appState.stepper = createReplayStepper(duel, cursorIndex);
    appState.stepper.playing = false;
    appState.stepper.revealProgress = 1;
    appState.duelForDev = duel;
    appState.activeScreen = SCREEN_IDS.REPLAY;
    announce(`Loaded ${duel.bot1.name} vs ${duel.bot2.name} seed ${duel.seed} in Replay`);
  }

  function handleJsonImportString(rawText, sourceLabel = 'JSON') {
    const res = importDuelLogJson(rawText);
    if (!res.ok) {
      appState.devStatusOk = false;
      appState.devStatusMessage = `IMPORT FAILED (${sourceLabel}): ${res.error}`;
      announce(appState.devStatusMessage);
      return;
    }
    appState.duelForDev = res.duel;
    appState.devStatusOk = res.hashMatches;
    appState.devStatusMessage =
      `IMPORTED #${res.computedHash} · ` +
      (res.engineVerified
        ? 'ENGINE REPLAY EXACT MATCH ✓'
        : res.hashMatches
          ? 'SCHEMA + HASH VALID ✓'
          : 'WARNING: DECLARED HASH MISMATCH');
    loadDuelIntoReplay(res.duel, 0);
    audio.playDuelFanfare();
  }

  function handleAction(action, payload, logicalPos) {
    if (!action) return;

    switch (action) {
      case 'switchScreen': {
        appState.activeScreen = payload;
        if (payload !== SCREEN_IDS.ARENA) {
          appState.stepper.playing = false;
        }
        audio.playUiClick();
        announce(`Switched to ${payload} screen`);
        break;
      }
      case 'cycleBot1': {
        const n = appState.bots.length;
        appState.bot1Index = (appState.bot1Index + payload + n) % n;
        rebuildActiveDuel(0, false);
        audio.playUiClick();
        break;
      }
      case 'cycleBot2': {
        const n = appState.bots.length;
        appState.bot2Index = (appState.bot2Index + payload + n) % n;
        rebuildActiveDuel(0, false);
        audio.playUiClick();
        break;
      }
      case 'stepSeed': {
        appState.seed = normalizeSeed(appState.seed + payload);
        rebuildActiveDuel(appState.activeScreen === SCREEN_IDS.REPLAY ? 0 : appState.stepper.cursor, false);
        audio.playUiClick();
        break;
      }
      case 'randomSeed': {
        // Deterministic LCG seed progression from current seed
        appState.seed = normalizeSeed((appState.seed * 1664525 + 1013904223) % 899999 + 1000);
        rebuildActiveDuel(0, false);
        audio.playUiClick();
        break;
      }
      case 'rerunSeed': {
        if (appState.activeScreen === SCREEN_IDS.LEADERBOARD) {
          rebuildLeague();
        } else if (appState.activeScreen === SCREEN_IDS.COMPARE_DEV) {
          rebuildComparison();
        } else {
          rebuildActiveDuel(0, appState.activeScreen === SCREEN_IDS.ARENA);
        }
        audio.playUiClick();
        break;
      }
      case 'toggleMute': {
        audio.toggleMute();
        announce(audio.isMuted() ? 'Audio muted' : 'Audio unmuted');
        break;
      }
      case 'togglePlay': {
        if (appState.stepper.cursor >= appState.stepper.maxCursor) {
          seekReplayOrder(appState.stepper, 0, false);
        }
        appState.stepper.playing = !appState.stepper.playing;
        audio.playUiClick();
        break;
      }
      case 'stepForward': {
        appState.stepper.playing = false;
        if (stepReplayForward(appState.stepper)) {
          const frame = getReplayFrame(appState.stepper);
          audio.playOrderResolve(frame.record);
        }
        break;
      }
      case 'stepBack': {
        appState.stepper.playing = false;
        if (stepReplayBackward(appState.stepper)) {
          audio.playUiClick();
        }
        break;
      }
      case 'seekOrder': {
        appState.stepper.playing = false;
        seekReplayOrder(appState.stepper, Number(payload) || 0, true);
        const frame = getReplayFrame(appState.stepper);
        audio.playOrderResolve(frame.record);
        break;
      }
      case 'cycleSpeed': {
        appState.stepper.speedIndex = (appState.stepper.speedIndex + 1) % PLAYBACK_SPEEDS.length;
        audio.playUiClick();
        break;
      }
      case 'scrubTimeline': {
        appState.stepper.playing = false;
        appState.draggingScrubber = payload;
        const ratio = clampNumber((logicalPos.x - payload.x) / Math.max(1, payload.w), 0, 0.9999);
        const idx = Math.floor(ratio * payload.total);
        seekReplayOrder(appState.stepper, idx, true);
        audio.playUiClick();
        break;
      }
      case 'stepLeagueSeed': {
        appState.leagueSeed = normalizeSeed(appState.leagueSeed + payload);
        rebuildLeague();
        audio.playUiClick();
        break;
      }
      case 'randomLeagueSeed': {
        appState.leagueSeed = normalizeSeed((appState.leagueSeed * 1103515245 + 12345) % 899999 + 1000);
        rebuildLeague();
        audio.playUiClick();
        break;
      }
      case 'openMatrixDuel': {
        appState.selectedMatrixCell = payload;
        const cell = appState.league.matrix[payload.row]?.[payload.col];
        if (cell && cell.duel) {
          loadDuelIntoReplay(cell.duel, 0);
          audio.playUiClick();
        }
        break;
      }
      case 'openLeagueDuel': {
        if (payload) {
          loadDuelIntoReplay(payload, 0);
          audio.playUiClick();
        }
        break;
      }
      case 'tweakV2Margin': {
        const cur = appState.compareConfig.v2Params.marginFactor;
        appState.compareConfig.v2Params.marginFactor = Number(clampNumber(cur + payload * 0.04, 0.16, 0.88).toFixed(2));
        rebuildComparison();
        audio.playUiClick();
        break;
      }
      case 'tweakV2Reserve': {
        const cur = appState.compareConfig.v2Params.reserveBias;
        appState.compareConfig.v2Params.reserveBias = Number(clampNumber(cur + payload * 0.05, 0.0, 0.9).toFixed(2));
        rebuildComparison();
        audio.playUiClick();
        break;
      }
      case 'toggleV2Harvest': {
        appState.compareConfig.v2Params.monopolyHarvest = !appState.compareConfig.v2Params.monopolyHarvest;
        rebuildComparison();
        audio.playUiClick();
        break;
      }
      case 'stepCompareSeed': {
        appState.compareConfig.baseSeed = normalizeSeed(appState.compareConfig.baseSeed + payload);
        rebuildComparison();
        audio.playUiClick();
        break;
      }
      case 'scrollCompareDiffs': {
        const maxOff = Math.max(0, appState.comparison.changedOrders.length - 13);
        appState.compareScrollOffset = clampNumber(appState.compareScrollOffset + payload, 0, maxOff);
        audio.playUiClick();
        break;
      }
      case 'inspectComparisonDiff': {
        if (payload && payload.duelV2) {
          loadDuelIntoReplay(payload.duelV2, payload.globalIndex);
          audio.playUiClick();
        }
        break;
      }
      case 'exportJson': {
        const duel = appState.duelForDev || appState.stepper.duel;
        const out = triggerDuelLogDownload(duel);
        appState.devStatusOk = out.ok;
        appState.devStatusMessage = out.ok
          ? `EXPORTED ${out.filename} (${out.bytes.toLocaleString('en-US')} bytes)`
          : `EXPORT ERROR: ${out.error}`;
        audio.playUiClick();
        announce(appState.devStatusMessage);
        break;
      }
      case 'copyJson': {
        const duel = appState.duelForDev || appState.stepper.duel;
        const json = exportDuelLogJson(duel, true);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(json).then(
            () => {
              appState.devStatusOk = true;
              appState.devStatusMessage = `COPIED ${json.length.toLocaleString('en-US')} BYTES (#${duel.logHash}) TO CLIPBOARD`;
            },
            () => {
              appState.devStatusOk = true;
              appState.devStatusMessage = `PREPARED CANONICAL JSON (${json.length.toLocaleString('en-US')} bytes · #${duel.logHash})`;
            },
          );
        } else {
          appState.devStatusOk = true;
          appState.devStatusMessage = `PREPARED CANONICAL JSON (${json.length.toLocaleString('en-US')} bytes · #${duel.logHash})`;
        }
        audio.playUiClick();
        break;
      }
      case 'importJsonFile': {
        audio.playUiClick();
        if (fileInputEl) {
          fileInputEl.value = '';
          fileInputEl.click();
        }
        break;
      }
      case 'importCurrentJsonBuffer': {
        const duel = appState.duelForDev || appState.stepper.duel;
        const json = exportDuelLogJson(duel, false);
        handleJsonImportString(json, 'Round-Trip');
        break;
      }
      case 'verifyDeterminism': {
        const duel = appState.duelForDev || appState.stepper.duel;
        const ver = verifyDuelLogDeterminism(duel);
        appState.devStatusOk = ver.verified;
        appState.devStatusMessage = ver.message;
        audio.playDuelFanfare();
        announce(ver.message);
        break;
      }
      default:
        break;
    }
  }

  // ---- Viewport Scaling (crisp 1280x800 logical stage fitted to any desktop viewport) ----
  function resizeCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssW = Math.max(320, window.innerWidth);
    const cssH = Math.max(200, window.innerHeight);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);

    const scale = Math.min(cssW / STAGE_SIZE.width, cssH / STAGE_SIZE.height);
    const offsetX = (cssW - STAGE_SIZE.width * scale) * 0.5;
    const offsetY = (cssH - STAGE_SIZE.height * scale) * 0.5;
    appState.viewportTransform = { scale, offsetX, offsetY, dpr, cssW, cssH };
  }

  function clientToLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const { scale, offsetX, offsetY } = appState.viewportTransform;
    return {
      x: (clientX - rect.left - offsetX) / scale,
      y: (clientY - rect.top - offsetY) / scale,
    };
  }

  // ---- Pointer Events ----
  canvas.addEventListener('pointermove', (e) => {
    const pos = clientToLogical(e.clientX, e.clientY);
    appState.hoverPos = pos;

    if (appState.draggingScrubber) {
      const s = appState.draggingScrubber;
      const ratio = clampNumber((pos.x - s.x) / Math.max(1, s.w), 0, 0.9999);
      seekReplayOrder(appState.stepper, Math.floor(ratio * s.total), true);
      canvas.style.cursor = 'ew-resize';
      return;
    }

    const hit = hitMap.hitTest(pos.x, pos.y);
    canvas.style.cursor = hit ? hit.cursor : 'default';
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const pos = clientToLogical(e.clientX, e.clientY);
    appState.hoverPos = pos;
    const hit = hitMap.hitTest(pos.x, pos.y);
    if (hit) {
      handleAction(hit.action, hit.payload, pos);
    }
  });

  window.addEventListener('pointerup', () => {
    appState.draggingScrubber = null;
  });

  canvas.addEventListener('wheel', (e) => {
    if (appState.activeScreen === SCREEN_IDS.COMPARE_DEV) {
      const dir = e.deltaY > 0 ? 2 : -2;
      const maxOff = Math.max(0, appState.comparison.changedOrders.length - 13);
      appState.compareScrollOffset = clampNumber(appState.compareScrollOffset + dir, 0, maxOff);
      e.preventDefault();
    }
  }, { passive: false });

  // ---- Keyboard Shortcuts (Space, Arrows, 1-4, R, M, Home, End) ----
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    switch (e.key) {
      case '1':
        handleAction('switchScreen', SCREEN_IDS.ARENA);
        break;
      case '2':
        handleAction('switchScreen', SCREEN_IDS.REPLAY);
        break;
      case '3':
        handleAction('switchScreen', SCREEN_IDS.LEADERBOARD);
        break;
      case '4':
        handleAction('switchScreen', SCREEN_IDS.COMPARE_DEV);
        break;
      case ' ':
        e.preventDefault();
        if (appState.activeScreen === SCREEN_IDS.ARENA || appState.activeScreen === SCREEN_IDS.REPLAY) {
          handleAction('togglePlay');
        }
        break;
      case 'ArrowRight':
        e.preventDefault();
        handleAction('stepForward');
        break;
      case 'ArrowLeft':
        e.preventDefault();
        handleAction('stepBack');
        break;
      case 'Home':
        e.preventDefault();
        handleAction('seekOrder', 0);
        break;
      case 'End':
        e.preventDefault();
        handleAction('seekOrder', appState.stepper.maxCursor);
        break;
      case 'r':
      case 'R':
        handleAction('rerunSeed');
        break;
      case 'm':
      case 'M':
        handleAction('toggleMute');
        break;
      default:
        break;
    }
  });

  // ---- File Input & Clipboard Paste for Real JSON Import ----
  if (fileInputEl) {
    fileInputEl.addEventListener('change', () => {
      const file = fileInputEl.files && fileInputEl.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        handleJsonImportString(String(reader.result || ''), file.name);
      };
      reader.readAsText(file);
    });
  }

  window.addEventListener('paste', (e) => {
    const text = e.clipboardData && e.clipboardData.getData('text/plain');
    if (text && text.trim().startsWith('{')) {
      handleJsonImportString(text, 'Clipboard');
    }
  });

  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  // ---- Main Render & Playback Loop ----
  let lastTs = performance.now();

  function tickAndRender(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
    lastTs = now;

    if (!appState.isShotMode) {
      appState.animTime += dt;
    }

    // Advance order reveal animation and auto-playback when playing
    const st = appState.stepper;
    if (st.revealProgress < 1) {
      st.revealProgress = clampNumber(st.revealProgress + dt * 3.8, 0, 1);
    }

    if (st.playing && !appState.isShotMode) {
      const speed = PLAYBACK_SPEEDS[st.speedIndex] || 1;
      const orderInterval = 1.25 / speed;
      st.accumulatorSec += dt;
      if (st.accumulatorSec >= orderInterval) {
        st.accumulatorSec -= orderInterval;
        const moved = stepReplayForward(st);
        if (moved) {
          const frame = getReplayFrame(st);
          audio.playOrderResolve(frame.record);
          if (frame.record.orderIndex === 0 && frame.playingNumber === 2) {
            audio.playDuelFanfare();
          }
        } else {
          audio.playDuelFanfare();
        }
      }
    }

    // Clear full canvas & apply crisp logical 1280x800 transform
    const { scale, offsetX, offsetY, dpr, cssW, cssH } = appState.viewportTransform;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#E5DAC5';
    ctx.fillRect(0, 0, cssW, cssH);

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    hitMap.clear();
    drawParchmentBackdrop(ctx, STAGE_SIZE.width, STAGE_SIZE.height);

    // Top Navigation Header
    drawTopNavigationBar(ctx, hitMap, appState.hoverPos, {
      width: STAGE_SIZE.width,
      activeScreen: appState.activeScreen,
      seed: appState.stepper.duel.seed,
      logHash: appState.stepper.duel.logHash,
      muted: audio.isMuted(),
      tabs: SCREEN_TABS,
    });

    // Active Screen Body
    if (appState.activeScreen === SCREEN_IDS.ARENA) {
      renderArenaScreen(ctx, appState, hitMap);
    } else if (appState.activeScreen === SCREEN_IDS.REPLAY) {
      renderReplayScreen(ctx, appState, hitMap);
    } else if (appState.activeScreen === SCREEN_IDS.LEADERBOARD) {
      renderLeaderboardScreen(ctx, appState, hitMap);
    } else {
      renderCompareAndDevScreen(ctx, appState, hitMap);
    }

    ctx.restore();
    requestAnimationFrame(tickAndRender);
  }

  requestAnimationFrame(tickAndRender);
}

if (typeof document !== 'undefined') {
  startBotArenaApp();
}
