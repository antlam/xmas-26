import { load, save, KEYS } from './storage';

// Sound is OFF by default. Nothing makes noise until a grown-up turns it on.
let enabled = load<boolean>(KEYS.sound, false);
let ac: AudioContext | null = null;
const listeners = new Set<(on: boolean) => void>();

export const isSoundOn = () => enabled;

export function setSoundOn(on: boolean) {
  enabled = on;
  save(KEYS.sound, on);
  if (on) audio();
  listeners.forEach((fn) => fn(on));
}

export function onSoundChange(fn: (on: boolean) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** The shared AudioContext, or null when sound is off or unavailable. */
export function audio(): AudioContext | null {
  if (!enabled) return null;
  try {
    if (!ac) ac = new AudioContext();
    if (ac.state === 'suspended') void ac.resume();
    return ac;
  } catch {
    return null;
  }
}

export interface ToneOpts {
  type?: OscillatorType;
  vol?: number;
  when?: number; // seconds from now
  slideTo?: number; // end frequency
  attack?: number;
}

export function tone(freq: number, dur = 0.15, opts: ToneOpts = {}) {
  const a = audio();
  if (!a) return;
  const { type = 'square', vol = 0.06, when = 0, slideTo, attack = 0.005 } = opts;
  const t0 = a.currentTime + when;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** Notes as frequencies: note('C5'), note('F#4'). */
export function note(name: string): number {
  const m = /^([A-G])(#|b)?(\d)$/.exec(name);
  if (!m) return 440;
  const base = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 }[m[1] as 'C'];
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  const semis = base + acc + (Number(m[3]) - 4) * 12;
  return 440 * Math.pow(2, semis / 12);
}

function seq(notes: string[], step = 0.09, opts: ToneOpts = {}) {
  notes.forEach((n, i) => tone(note(n), step * 1.4, { ...opts, when: i * step }));
}

// Small chiptune / chime effects shared by every day.
export const sfx = {
  click: () => tone(660, 0.05, { type: 'triangle', vol: 0.05 }),
  pop: () => tone(520, 0.12, { type: 'sine', vol: 0.09, slideTo: 880 }),
  plink: (i = 0) => tone(note(['C5', 'D5', 'E5', 'G5', 'A5', 'C6'][i % 6]), 0.25, { type: 'triangle', vol: 0.07 }),
  coin: () => seq(['B5', 'E6'], 0.07),
  bonus: () => seq(['C6', 'E6', 'G6', 'C7'], 0.06),
  bump: () => tone(180, 0.18, { type: 'square', vol: 0.05, slideTo: 90 }),
  silly: () => tone(300, 0.3, { type: 'sawtooth', vol: 0.04, slideTo: 120 }),
  jump: () => tone(300, 0.15, { type: 'square', vol: 0.05, slideTo: 700 }),
  start: () => seq(['C5', 'E5', 'G5', 'C6'], 0.08),
  win: () => seq(['C5', 'E5', 'G5', 'C6', 'G5', 'C6', 'E6'], 0.11, { type: 'square', vol: 0.05 }),
  chime: () => seq(['G5', 'C6', 'E6', 'G6'], 0.12, { type: 'triangle', vol: 0.06 }),
};
