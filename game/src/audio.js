// audio.js — tiny synthesized sound effects through WebAudio.
// No audio files: every blip is an oscillator, so the game stays offline.

export function createAudio() {
  return {
    ctx: null,
    muted: false,
    mineTick: 0,
  };
}

function ensureContext(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === "suspended") audio.ctx.resume();
    return audio.ctx;
  }
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  audio.ctx = new Ctor();
  return audio.ctx;
}

function blip(audio, freq, duration, type, gainValue, slideTo) {
  if (audio.muted) return;
  const ctx = ensureContext(audio);
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
  gain.gain.setValueAtTime(gainValue, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}

export function playMineTick(audio) {
  // Throttle the mining tick so the beam hums instead of screeching.
  const now = performance.now();
  if (now - audio.mineTick < 140) return;
  audio.mineTick = now;
  blip(audio, 210 + Math.random() * 60, 0.09, "square", 0.045, 140);
}

export function playSell(audio) {
  blip(audio, 660, 0.12, "sine", 0.09, 880);
  setTimeout(() => blip(audio, 990, 0.16, "sine", 0.08, 1320), 90);
}

export function playSalvage(audio) {
  blip(audio, 520, 0.1, "triangle", 0.09, 780);
  setTimeout(() => blip(audio, 780, 0.14, "triangle", 0.09, 1170), 110);
}

export function playCrash(audio) {
  blip(audio, 140, 0.28, "sawtooth", 0.12, 55);
}

export function playDock(audio) {
  blip(audio, 440, 0.1, "sine", 0.07, 550);
}

export function playWin(audio) {
  [523, 659, 784, 1047].forEach((f, i) =>
    setTimeout(() => blip(audio, f, 0.22, "triangle", 0.1), i * 130));
}

export function playLose(audio) {
  [392, 330, 262].forEach((f, i) =>
    setTimeout(() => blip(audio, f, 0.3, "sawtooth", 0.07), i * 170));
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  return audio.muted;
}
