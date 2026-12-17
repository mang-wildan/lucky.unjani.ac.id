const STORAGE_KEY = 'undian-sound';
const AudioCtor =
  typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;

export const soundSupported = Boolean(AudioCtor);

let enabled = true;
try {
  enabled = window.localStorage.getItem(STORAGE_KEY) !== 'off';
} catch {
  enabled = true;
}

let ctx = null;
let master = null;
let noiseBuffer = null;
const active = new Set();

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function ensureContext() {
  if (!soundSupported || !enabled) return null;
  if (!ctx) {
    try {
      ctx = new AudioCtor();
      master = ctx.createGain();
      master.gain.value = 0.9;
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -18;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.2;
      master.connect(compressor);
      compressor.connect(ctx.destination);
    } catch {
      ctx = null;
      master = null;
      return null;
    }
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function track(source, start, stop) {
  active.add(source);
  source.onended = () => active.delete(source);
  try {
    source.start(start);
    if (stop) source.stop(stop);
  } catch {
    active.delete(source);
  }
}

function envelope(c, start, attack, decay, peak) {
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + attack + decay);
  return gain;
}

function tone(c, { start, freq, endFreq = freq, type = 'sine', attack = 0.006, decay = 0.12, gain = 0.08 }) {
  const osc = c.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, freq), start);
  if (endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + attack + decay);
  }
  const amp = envelope(c, start, attack, decay, gain);
  osc.connect(amp);
  amp.connect(master);
  track(osc, start, start + attack + decay + 0.06);
}

function noise(c, { start, duration = 0.2, gain = 0.08, freqStart = 600, freqEnd = 1200, q = 0.8, attack = 0.02 }) {
  if (!noiseBuffer) {
    const length = Math.floor(c.sampleRate * 1.2);
    noiseBuffer = c.createBuffer(1, length, c.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) {
      data[index] = Math.random() * 2 - 1;
    }
  }
  const source = c.createBufferSource();
  source.buffer = noiseBuffer;
  source.loop = true;
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = q;
  filter.frequency.setValueAtTime(Math.max(30, freqStart), start);
  filter.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), start + duration);
  const amp = c.createGain();
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(filter);
  filter.connect(amp);
  amp.connect(master);
  track(source, start, start + duration + 0.06);
}

function tick(c, start, { freq = 1080, gain = 0.05, duration = 0.034, click = true } = {}) {
  tone(c, {
    start,
    freq,
    endFreq: freq * 0.62,
    type: 'triangle',
    attack: 0.004,
    decay: duration,
    gain
  });
  if (click) {
    noise(c, {
      start,
      duration: 0.028,
      gain: gain * 0.55,
      freqStart: 2600,
      freqEnd: 1200,
      q: 1.2,
      attack: 0.002
    });
  }
}

function chime(c, start, notes = [784, 1046.5, 1318.5], gain = 0.055) {
  notes.forEach((freq, index) => {
    const at = start + index * 0.075;
    tone(c, { start: at, freq, type: 'sine', attack: 0.012, decay: 1.15, gain });
    tone(c, { start: at, freq: freq * 2.01, type: 'sine', attack: 0.008, decay: 0.5, gain: gain * 0.32 });
  });
}

function playRodaSpin(
  c,
  start,
  { durationMs = 3000, chargeMs = 500, slow = false, resume = false, startProgress = 0 } = {}
) {
  const total = Math.max(600, Number(durationMs) || 3000);
  const charge = resume ? 0 : clamp(Number(chargeMs) || 500, 120, total * 0.4);
  const isSlow = Boolean(slow) || total > 10000;
  const from = resume ? clamp(Number(startProgress) || 0, 0, 0.97) : 0;
  if (!resume) {
    noise(c, { start, duration: isSlow ? 0.95 : 0.68, gain: 0.055, freqStart: 170, freqEnd: 470, q: 0.7, attack: 0.14 });
    tone(c, { start, freq: 70, endFreq: 98, type: 'sine', attack: 0.14, decay: 0.42, gain: 0.09 });
    for (const ms of [90, 250, 390]) {
      tick(c, start + ms / 1000, { freq: 760, gain: 0.032, duration: 0.045 });
    }
  } else {
    noise(c, { start, duration: 0.5, gain: 0.04, freqStart: 220, freqEnd: 720, q: 0.7, attack: 0.1 });
  }
  const remaining = Math.max(1, resume ? total : total - charge);
  let elapsed = 0;
  let index = 0;
  while (elapsed < remaining - 70) {
    const ratio = clamp(elapsed / remaining, 0, 1);
    const progress = clamp(from + (1 - from) * ratio, 0, 1);
    tick(c, start + elapsed / 1000, {
      freq: 1000 + (index % 4) * 65 - progress * 170,
      gain: 0.05 * (1 - progress * 0.45),
      duration: isSlow ? 0.036 : 0.03,
      click: !isSlow || index % 5 === 0
    });
    elapsed += isSlow ? 104 + progress * 440 : 42 + progress * 150;
    index += 1;
  }
}

const FANFARE_MIDI = (note) => 440 * Math.pow(2, (note - 69) / 12);

function brass(c, { start, freq, duration = 0.3, gain = 0.05 }) {
  const osc = c.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(freq, start);
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(3400, freq * 5.5), start);
  filter.Q.value = 0.6;
  const amp = c.createGain();
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.03);
  amp.gain.setValueAtTime(gain, start + Math.max(0.05, duration * 0.55));
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration + 0.12);
  osc.connect(filter);
  filter.connect(amp);
  amp.connect(master);
  track(osc, start, start + duration + 0.16);
  tone(c, { start, freq: freq * 2, type: 'sine', attack: 0.02, decay: duration * 0.8, gain: gain * 0.26 });
}

function fanfare(c, start) {
  // Pickup G4-C5-E5-G5, lalu IV, V, dan akor I yang ditahan.
  [
    [67, 0.0, 0.2],
    [72, 0.11, 0.2],
    [76, 0.22, 0.2],
    [79, 0.33, 0.24]
  ].forEach(([note, offset, duration]) => {
    brass(c, { start: start + offset, freq: FANFARE_MIDI(note), duration, gain: 0.085 });
  });
  [77, 81, 84, 89].forEach((note, index) => {
    brass(c, { start: start + 0.52, freq: FANFARE_MIDI(note), duration: 0.42, gain: index === 0 ? 0.075 : 0.06 });
  });
  [79, 83, 86, 91].forEach((note, index) => {
    brass(c, { start: start + 1.02, freq: FANFARE_MIDI(note), duration: 0.4, gain: index === 0 ? 0.075 : 0.06 });
  });
  [72, 76, 79, 84, 88, 91].forEach((note, index) => {
    brass(c, {
      start: start + 1.48,
      freq: FANFARE_MIDI(note),
      duration: index < 2 ? 1.35 : 1.55,
      gain: index < 2 ? 0.075 : 0.058
    });
  });
  tone(c, { start: start + 0.52, freq: 110, endFreq: 70, type: 'sine', attack: 0.015, decay: 0.35, gain: 0.11 });
  tone(c, { start: start + 1.48, freq: 96, endFreq: 58, type: 'sine', attack: 0.015, decay: 0.65, gain: 0.16 });
  chime(c, start + 0.5, [1046.5, 1318.5, 1568], 0.07);
  chime(c, start + 1.48, [1046.5, 1318.5, 1568, 2093], 0.085);
  for (const [offset, freq] of [
    [0.42, 1568],
    [0.58, 2093],
    [0.74, 1760],
    [0.94, 2349],
    [1.18, 2093],
    [1.42, 2637],
    [1.72, 2093],
    [1.9, 2637],
    [2.1, 3136]
  ]) {
    tone(c, { start: start + offset, freq, type: 'sine', attack: 0.008, decay: 0.35, gain: 0.038 });
  }
  noise(c, { start, duration: 3.0, gain: 0.078, freqStart: 4200, freqEnd: 7600, q: 0.7, attack: 0.25 });
  noise(c, { start: start + 0.25, duration: 2.9, gain: 0.068, freqStart: 900, freqEnd: 2200, q: 0.55, attack: 0.45 });
  noise(c, { start: start + 0.9, duration: 2.4, gain: 0.05, freqStart: 1800, freqEnd: 3200, q: 0.8, attack: 0.35 });
  for (const [offset, freq] of [
    [0.62, 1760],
    [0.84, 2093],
    [1.08, 1568],
    [1.34, 2349],
    [1.62, 2093],
    [1.84, 2637],
    [2.08, 2093]
  ]) {
    tick(c, start + offset, { freq, gain: 0.042, duration: 0.028 });
  }
}

function playCueInternal(c, name, start, options) {
  switch (name) {
    case 'tick':
      tick(c, start, { freq: options.freq || 980, gain: options.gain || 0.045 });
      break;
    case 'stack':
      tone(c, { start, freq: 170, endFreq: 92, type: 'sine', attack: 0.006, decay: 0.1, gain: 0.13 });
      noise(c, { start, duration: 0.09, gain: 0.05, freqStart: 520, freqEnd: 240, q: 0.7, attack: 0.008 });
      break;
    case 'whoosh':
      noise(c, {
        start,
        duration: (options.durationMs || 560) / 1000,
        gain: options.gain || 0.075,
        freqStart: 300,
        freqEnd: 1500,
        q: 0.75,
        attack: 0.07
      });
      break;
    case 'riffle':
      noise(c, { start, duration: 0.075, gain: 0.065, freqStart: 1900, freqEnd: 720, q: 1.1, attack: 0.005 });
      tick(c, start + 0.012, { freq: 1320 + (options.variant || 0) * 90, gain: 0.036, duration: 0.026 });
      break;
    case 'scatter':
      noise(c, { start, duration: 0.46, gain: 0.105, freqStart: 320, freqEnd: 1900, q: 0.8, attack: 0.03 });
      for (const [offset, freq] of [[0.02, 1240], [0.08, 1480], [0.15, 1100], [0.23, 1620]]) {
        tick(c, start + offset, { freq, gain: 0.032, duration: 0.028 });
      }
      break;
    case 'select':
      chime(c, start, [880, 1318.5], 0.042);
      break;
    case 'lock':
      tone(c, { start, freq: 190, endFreq: 82, type: 'triangle', attack: 0.004, decay: 0.16, gain: 0.19 });
      noise(c, { start, duration: 0.08, gain: 0.085, freqStart: 1100, freqEnd: 280, q: 0.9, attack: 0.003 });
      break;
    case 'flip':
      noise(c, { start, duration: 0.34, gain: 0.085, freqStart: 620, freqEnd: 2100, q: 0.9, attack: 0.04 });
      tick(c, start + 0.25, { freq: 860, gain: 0.03, duration: 0.03 });
      break;
    case 'chime':
      chime(c, start);
      break;
    case 'prize':
      chime(c, start, [1318.5, 1568, 2093], 0.036);
      break;
    case 'reveal':
      noise(c, { start, duration: 0.62, gain: 0.07, freqStart: 300, freqEnd: 1500, q: 0.75, attack: 0.08 });
      chime(c, start + 0.03);
      for (const [offset, freq] of [[0.16, 1760], [0.26, 2093], [0.36, 1568]]) {
        tick(c, start + offset, { freq, gain: 0.024, duration: 0.03 });
      }
      break;
    case 'rodaSpin':
      playRodaSpin(c, start, options);
      break;
    case 'fanfare':
      fanfare(c, start);
      break;
    case 'toggle':
      tick(c, start, { freq: 920, gain: 0.035, duration: 0.03 });
      break;
    default:
      break;
  }
}

export function isSoundEnabled() {
  return enabled;
}

export function primeSound() {
  if (enabled) ensureContext();
}

export function setSoundEnabled(next) {
  enabled = Boolean(next);
  try {
    window.localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off');
  } catch {
    // Preference stays in memory when storage is unavailable.
  }
  if (!enabled) {
    stopCues();
    if (ctx && ctx.state === 'running') {
      ctx.suspend().catch(() => {});
    }
  } else {
    const c = ensureContext();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  }
  return enabled;
}

export function playCue(name, options = {}) {
  if (!enabled) return;
  const c = ensureContext();
  if (!c || !master) return;
  const start = c.currentTime + 0.02 + Math.max(0, Number(options.delayMs) || 0) / 1000;
  playCueInternal(c, name, start, options);
}

export function stopCues() {
  for (const source of active) {
    try {
      source.onended = null;
      source.stop();
    } catch {
      // Source already stopped.
    }
  }
  active.clear();
}
