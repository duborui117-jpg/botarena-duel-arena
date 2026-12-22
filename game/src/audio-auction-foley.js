// Soft procedural WebAudio auction-house foley: wooden gavel taps, warm marimba
// chimes for winning bids, crisp ledger clicks, and muted pass ticks. No harsh beeps.

/**
 * Create a lightweight, muteable WebAudio synthesizer for auction foley.
 */
export function createAuctionAudio() {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      try {
        ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playSoftTone({ freq, endFreq = freq, duration = 0.09, gain = 0.05, type = 'triangle', delay = 0 }) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(amp);
    amp.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  /**
   * Subtle wooden/paper UI button click.
   */
  function playUiClick() {
    playSoftTone({ freq: 520, endFreq: 310, duration: 0.04, gain: 0.035, type: 'triangle' });
  }

  /**
   * Warm gavel tap + soft bell chime when an order resolves in Arena/Replay.
   */
  function playOrderResolve(record) {
    if (!record) return;
    if (record.winnerSeat === null) {
      // Muted double wood tick for unsold order
      playSoftTone({ freq: 210, endFreq: 155, duration: 0.06, gain: 0.032, type: 'sine' });
      playSoftTone({ freq: 175, endFreq: 130, duration: 0.06, gain: 0.025, type: 'sine', delay: 0.055 });
      return;
    }

    // Soft wooden gavel thump
    playSoftTone({ freq: 185, endFreq: 95, duration: 0.07, gain: 0.048, type: 'triangle' });

    // Gentle marimba/brass interval based on winning seat & profit size
    const baseNote = record.winnerSeat === 'A' ? 392 : 330; // G4 vs E4
    const fifth = baseNote * 1.498;
    const profitBoost = Math.min(1.18, 1 + record.profit * 0.012);
    playSoftTone({
      freq: baseNote * profitBoost,
      duration: 0.13,
      gain: 0.04,
      type: 'sine',
      delay: 0.02,
    });
    if (record.outcomeType === 'tie_seat_a' || record.profit >= 7) {
      playSoftTone({
        freq: fifth * profitBoost,
        duration: 0.16,
        gain: 0.032,
        type: 'sine',
        delay: 0.07,
      });
    }
  }

  /**
   * Warm three-note chord when switching playings or finishing a duel.
   */
  function playDuelFanfare() {
    playSoftTone({ freq: 330, duration: 0.16, gain: 0.038, type: 'sine', delay: 0.0 });
    playSoftTone({ freq: 440, duration: 0.18, gain: 0.036, type: 'sine', delay: 0.08 });
    playSoftTone({ freq: 523.25, duration: 0.24, gain: 0.034, type: 'sine', delay: 0.16 });
  }

  function isMuted() {
    return muted;
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    return muted;
  }

  function toggleMute() {
    muted = !muted;
    if (!muted) playUiClick();
    return muted;
  }

  return {
    playUiClick,
    playOrderResolve,
    playDuelFanfare,
    isMuted,
    setMuted,
    toggleMute,
  };
}
