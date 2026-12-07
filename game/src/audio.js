// Stadium Strikers — synthesized sound effects.
// Every sound is generated with the Web Audio API at run time; there are
// no audio files. Sounds are unlocked by the first user gesture.

let ctx = null;
let crowdGain = null;
let crowdOn = false;

export function unlockAudio() {
  if (ctx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    // A low bed of crowd murmur, kept very quiet under the action.
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.25;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.6;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.0;
    src.connect(filter).connect(crowdGain).connect(ctx.destination);
    src.start();
  } catch {
    ctx = null;
  }
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, vol, freq) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t);
}

export function playKick(hard) {
  tone(hard ? 130 : 170, 0.09, 'sine', 0.5, 60);
  noiseBurst(0.05, hard ? 0.35 : 0.18, 900);
}

export function playWhistle(times) {
  if (!ctx) return;
  for (let i = 0; i < times; i++) {
    setTimeout(() => tone(2350, 0.28, 'square', 0.12), i * 340);
  }
}

export function playGoalCheer() {
  noiseBurst(1.6, 0.55, 800);
  tone(523, 0.5, 'triangle', 0.2, 784);
  tone(659, 0.5, 'triangle', 0.18, 880);
  if (crowdGain) {
    crowdGain.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 0.3);
    crowdGain.gain.linearRampToValueAtTime(0.012, ctx.currentTime + 3.5);
  }
}

export function playClick() {
  tone(660, 0.06, 'triangle', 0.15, 880);
}

export function setCrowdLevel(level) {
  if (crowdGain && ctx) {
    crowdGain.gain.linearRampToValueAtTime(level, ctx.currentTime + 0.5);
  }
  crowdOn = level > 0.005;
}

export function crowdIsOn() {
  return crowdOn;
}
