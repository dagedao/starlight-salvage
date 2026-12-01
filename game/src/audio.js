// Sound, synthesised live with WebAudio: no audio files, no network. Each effect is a
// short oscillator sweep or a burst of filtered noise, kept quiet and out of the way.
// The context is created on the first user gesture and stays silent until then, so the
// deterministic screenshot scenes never depend on sound.

let context = null;
let master = null;

function ensureContext() {
  if (context !== null) return context;
  try {
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0.12;
    master.connect(context.destination);
  } catch {
    context = null;
  }
  return context;
}

/** Call from a user gesture (start, fire) so the browser lets sound play. */
export function unlockAudio() {
  const ctx = ensureContext();
  if (ctx !== null && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function tone(freqFrom, freqTo, seconds, type, when = 0) {
  const ctx = ensureContext();
  if (ctx === null || master === null) return;
  try {
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), start + seconds);
    gain.gain.setValueAtTime(0.9, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  } catch {
    // Sound is decoration: a failure here must never break the game.
  }
}

function noise(seconds, freq) {
  const ctx = ensureContext();
  if (ctx === null || master === null) return;
  try {
    const start = ctx.currentTime;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.7, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  } catch {
    // Sound is decoration: a failure here must never break the game.
  }
}

export const sfx = {
  shoot() {
    tone(720, 240, 0.09, 'square');
  },
  collect(combo) {
    const base = 620 + Math.min(combo, 5) * 70;
    tone(base, base * 1.5, 0.12, 'sine');
    tone(base * 1.5, base * 2, 0.12, 'sine', 0.05);
  },
  explosion() {
    noise(0.28, 900);
    tone(160, 40, 0.25, 'sawtooth');
  },
  hit() {
    noise(0.2, 500);
    tone(220, 55, 0.3, 'triangle');
  },
  shield() {
    tone(340, 660, 0.16, 'sine');
  },
  waveClear() {
    tone(520, 520, 0.1, 'sine');
    tone(660, 660, 0.1, 'sine', 0.09);
    tone(880, 880, 0.16, 'sine', 0.18);
  },
  gameOver() {
    tone(420, 400, 0.22, 'triangle');
    tone(320, 300, 0.22, 'triangle', 0.2);
    tone(210, 140, 0.4, 'triangle', 0.4);
  },
  extraLife() {
    tone(660, 660, 0.09, 'sine');
    tone(880, 880, 0.09, 'sine', 0.08);
    tone(1320, 1320, 0.14, 'sine', 0.16);
  },
};
