// sound.js — tiny synthesised sound effects, made with WebAudio only.
// No audio files, no network: every sound is an oscillator or a burst
// of filtered noise built in code. All calls are safe before any user
// gesture (the context is created lazily and guarded).

let ctx = null;
let muted = false;

export function isMuted() {
  return muted;
}
export function toggleMute() {
  muted = !muted;
  return muted;
}

function audio() {
  if (muted) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq, dur, type, gain, slideTo) {
  const ac = audio();
  if (!ac) return;
  try {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur + 0.02);
  } catch {
    /* sound is decoration; never break the game */
  }
}

function noiseBurst(dur, gain, filterFreq) {
  const ac = audio();
  if (!ac) return;
  try {
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const g = ac.createGain();
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(ac.destination);
    src.start();
  } catch {
    /* sound is decoration; never break the game */
  }
}

/** Boot thump when a foot meets the ball. */
export function playKick(hard) {
  tone(hard ? 150 : 110, 0.09, 'sine', hard ? 0.5 : 0.3, 55);
  noiseBurst(0.05, hard ? 0.25 : 0.12, 900);
}

/** Referee whistle: two short blasts. */
export function playWhistle(long) {
  tone(2150, long ? 0.7 : 0.16, 'square', 0.12);
  if (long) setTimeout(() => tone(2150, 0.5, 'square', 0.12), 180);
}

/** Crowd roar after a goal: a swell of noise plus a rising cheer tone. */
export function playCheer() {
  noiseBurst(1.4, 0.4, 1200);
  tone(520, 0.9, 'sawtooth', 0.05, 880);
}

/** Small click for menus and the kickoff. */
export function playClick() {
  tone(660, 0.06, 'triangle', 0.15);
}
