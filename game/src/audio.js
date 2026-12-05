// Tiny synthesized sound effects for STARFALL SALVAGE.
// Everything is an oscillator through WebAudio: no audio files, no network.
// The context is created on the first user gesture (browsers require that),
// and every call is a no-op when audio is unavailable or muted.

export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    /** Create the context (call from a user gesture). Safe to call twice. */
    unlock() {
      if (audio.ctx) {
        if (audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
        return;
      }
      try {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return;
        audio.ctx = new Ctor();
      } catch {
        audio.ctx = null;
      }
    },
    toggle() {
      audio.muted = !audio.muted;
      return audio.muted;
    },
  };

  /** One oscillator blip: frequency slides from `from` to `to` over `dur`. */
  function blip(from, to, dur, type, gain) {
    if (!audio.ctx || audio.muted) return;
    try {
      const t = audio.ctx.currentTime;
      const osc = audio.ctx.createOscillator();
      const g = audio.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + dur);
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(audio.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      // Sound is garnish; a failure must never break the game.
    }
  }

  return {
    ...audio,
    scan() {
      blip(880, 220, 0.5, 'sine', 0.12);
    },
    survey() {
      blip(520, 780, 0.18, 'triangle', 0.14);
      setTimeout(() => blip(780, 1040, 0.22, 'triangle', 0.12), 140);
    },
    discovery() {
      [660, 880, 1320].forEach((f, i) => setTimeout(() => blip(f, f, 0.3, 'sine', 0.12), i * 110));
    },
    dock() {
      blip(180, 90, 0.25, 'sine', 0.16);
    },
    warning() {
      blip(220, 160, 0.3, 'sawtooth', 0.08);
    },
    win() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, f, 0.35, 'triangle', 0.12), i * 130));
    },
  };
}
