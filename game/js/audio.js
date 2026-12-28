// CROOKED ICE — audio.js
// Procedural club sounds, no files: granite clack, board thock,
// brush swish, the long hush of a running stone, and a small
// brass figure when an end is scored. Everything is WebAudio
// oscillators and filtered noise, started on the first gesture.

let ctx = null;
let slideGain = null;
let slideFilter = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer; noise.loop = true;
  slideFilter = ctx.createBiquadFilter();
  slideFilter.type = "bandpass"; slideFilter.frequency.value = 420;
  slideFilter.Q.value = 0.7;
  slideGain = ctx.createGain(); slideGain.gain.value = 0;
  noise.connect(slideFilter).connect(slideGain).connect(ctx.destination);
  noise.start();
  return ctx;
}

function noiseBurst(freq, q, gain, dur) {
  if (!ctx) return;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass"; filter.frequency.value = freq; filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start();
}

function tone(freq, gain, dur, type = "sine", when = 0) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  const t0 = ctx.currentTime + when;
  osc.type = type; osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

export function clack(impact) {
  const v = Math.min(1, impact / 260);
  noiseBurst(2100, 6, 0.22 * v + 0.03, 0.09);
  tone(1180, 0.1 * v, 0.07, "triangle");
}

export function boardThock(impact) {
  const v = Math.min(1, impact / 300);
  noiseBurst(240, 2.2, 0.3 * v + 0.04, 0.16);
  tone(96, 0.22 * v, 0.18, "sine");
}

export function brushSwish(strength) {
  noiseBurst(1500, 0.8, 0.05 + strength * 0.05, 0.14);
}

export function releaseStone() {
  noiseBurst(700, 1.2, 0.08, 0.2);
}

export function scoreFigure(points) {
  const notes = [392, 494, 587, 784];
  for (let i = 0; i < Math.min(4, Math.max(1, points)); i++) {
    tone(notes[i], 0.09, 0.34, "triangle", i * 0.11);
  }
}

export function setSlide(speed, sweeping) {
  if (!ctx || !slideGain) return;
  const target = speed > 12 ? Math.min(0.11, speed / 4200) : 0;
  slideGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
  slideFilter.frequency.setTargetAtTime(
    sweeping ? 900 : 420 + speed * 0.5, ctx.currentTime, 0.08);
}
