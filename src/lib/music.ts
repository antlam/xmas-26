// Background holiday music: three public-domain carols played as a soft
// chiptune (square-wave tune, triangle bass), looping one after another.
// It only plays while sound is on AND music is on, and pauses on days that
// make their own music.
import { audio, isSoundOn, note, onSoundChange } from './sound';
import { load, save } from './storage';

type Part = [string, number][]; // [note or 'R' for a rest, length in beats]
interface Song {
  name: string;
  bpm: number;
  tune: Part;
  bass: Part;
}

const MUSIC_KEY = 'music';

// Write a part as "E5:1 E5:1 E5:2 R:1"; a missing length means one beat.
const part = (src: string): Part =>
  src
    .trim()
    .split(/\s+/)
    .map((t) => {
      const [n, len] = t.split(':');
      return [n, len ? Number(len) : 1];
    });

const SONGS: Song[] = [
  {
    name: 'Jingle Bells',
    bpm: 168,
    tune: part(`
      E5 E5 E5:2  E5 E5 E5:2  E5 G5 C5:1.5 D5:0.5  E5:4
      F5 F5 F5:1.5 F5:0.5  F5 E5 E5 E5:0.5 E5:0.5  E5 D5 D5 E5  D5:2 G5:2
      E5 E5 E5:2  E5 E5 E5:2  E5 G5 C5:1.5 D5:0.5  E5:4
      F5 F5 F5:1.5 F5:0.5  F5 E5 E5 E5:0.5 E5:0.5  G5 G5 F5 D5  C5:4`),
    bass: part(`
      C3:2 G3:2  C3:2 G3:2  C3:2 G3:2  C3:2 G3:2
      F3:2 C3:2  C3:2 G3:2  D3:2 A3:2  G3:2 D3:2
      C3:2 G3:2  C3:2 G3:2  C3:2 G3:2  C3:2 G3:2
      F3:2 C3:2  C3:2 G3:2  G3:2 G2:2  C3:4`),
  },
  {
    name: 'Deck the Halls',
    bpm: 132,
    tune: part(`
      G5:1.5 F5:0.5 E5 D5  C5 D5 E5 C5  D5:0.5 E5:0.5 F5:0.5 D5:0.5 E5:1.5 D5:0.5  C5 B4 C5:2
      G5:1.5 F5:0.5 E5 D5  C5 D5 E5 C5  D5:0.5 E5:0.5 F5:0.5 D5:0.5 E5:1.5 D5:0.5  C5 B4 C5:2
      D5:1.5 E5:0.5 F5 D5  E5:1.5 F5:0.5 G5 D5  E5:0.5 F#5:0.5 G5 A5:0.5 B5:0.5 C6  B5 A5 G5:2
      G5:1.5 F5:0.5 E5 D5  C5 D5 E5 C5  A5:0.5 A5:0.5 A5:0.5 A5:0.5 G5:1.5 F5:0.5  E5 D5 C5:2`),
    bass: part(`
      C3:4  C3:2 A2:2  G2:2 C3:2  G2:2 C3:2
      C3:4  C3:2 A2:2  G2:2 C3:2  G2:2 C3:2
      G2:4  C3:4  C3:2 D3:2  G2:4
      C3:4  C3:2 A2:2  F2:2 C3:2  G2:2 C3:2`),
  },
  {
    name: 'We Wish You a Merry Christmas',
    bpm: 150,
    tune: part(`
      D5
      G5 G5:0.5 A5:0.5 G5:0.5 F#5:0.5  E5 E5 E5
      A5 A5:0.5 B5:0.5 A5:0.5 G5:0.5  F#5 D5 D5
      B5 B5:0.5 C6:0.5 B5:0.5 A5:0.5  G5 E5 D5:0.5 D5:0.5
      E5 A5 F#5  G5:2 D5
      G5 G5:0.5 A5:0.5 G5:0.5 F#5:0.5  E5 E5 E5
      A5 A5:0.5 B5:0.5 A5:0.5 G5:0.5  F#5 D5 D5
      B5 B5:0.5 C6:0.5 B5:0.5 A5:0.5  G5 E5 D5:0.5 D5:0.5
      E5 A5 F#5  G5:3`),
    bass: part(`
      R
      G2:3 C3:3 A2:3 D3:3 B2:3 C3:3 D3:3 G2:2 R
      G2:3 C3:3 A2:3 D3:3 B2:3 C3:3 D3:3 G2:3`),
  },
];

let wanted = load<boolean>(MUSIC_KEY, true);
let paused = false; // a day that makes its own music
let timer = 0;
let master: GainNode | null = null;
const listeners = new Set<(on: boolean) => void>();

// Where we are: which song, the next note of each part, and when it starts.
let song = 0;
const pos = { tune: 0, bass: 0 };
const at = { tune: 0, bass: 0 };

export const isMusicOn = () => wanted;

export function setMusicOn(on: boolean) {
  wanted = on;
  save(MUSIC_KEY, on);
  listeners.forEach((fn) => fn(on));
  update();
}

export function onMusicChange(fn: (on: boolean) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Days with their own music call this so the carols step aside. */
export function pauseMusic(p: boolean) {
  paused = p;
  update();
}

function playNote(a: AudioContext, out: AudioNode, name: string, start: number, len: number, bass: boolean) {
  if (name === 'R') return;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = bass ? 'triangle' : 'square';
  osc.frequency.value = note(name);
  const peak = bass ? 0.11 : 0.045;
  const end = start + len * 0.92;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(peak * 0.55, start + Math.min(0.15, len * 0.5));
  gain.gain.setValueAtTime(peak * 0.55, Math.max(start + 0.02, end - 0.04));
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  osc.connect(gain).connect(out);
  osc.start(start);
  osc.stop(end + 0.02);
}

// Schedule a little ahead of the clock so timers being late never makes the tune stumble.
function tick() {
  const a = audio();
  if (!a || !master) return;
  const ahead = a.currentTime + 0.35;
  for (;;) {
    const s = SONGS[song];
    const beat = 60 / s.bpm;
    const tuneDone = pos.tune >= s.tune.length;
    const bassDone = pos.bass >= s.bass.length;
    if (tuneDone && bassDone) {
      // A short breath, then the next carol.
      const next = Math.max(at.tune, at.bass) + beat * 2;
      song = (song + 1) % SONGS.length;
      pos.tune = pos.bass = 0;
      at.tune = at.bass = next;
      continue;
    }
    const which: 'tune' | 'bass' = tuneDone ? 'bass' : bassDone ? 'tune' : at.tune <= at.bass ? 'tune' : 'bass';
    if (at[which] > ahead) break;
    const [n, len] = s[which][pos[which]];
    playNote(a, master, n, at[which], len * beat, which === 'bass');
    at[which] += len * beat;
    pos[which]++;
  }
}

function start() {
  const a = audio();
  if (!a || timer) return;
  master = a.createGain();
  master.gain.value = 1;
  master.connect(a.destination);
  const t = a.currentTime + 0.15;
  // Pick up where we left off in the song list, from the top of that carol.
  pos.tune = pos.bass = 0;
  at.tune = at.bass = t;
  timer = window.setInterval(tick, 60);
  tick();
}

function stop() {
  if (timer) clearInterval(timer);
  timer = 0;
  const a = audio();
  if (master && a) {
    // Fade out instead of cutting notes off.
    const m = master;
    m.gain.setTargetAtTime(0, a.currentTime, 0.05);
    setTimeout(() => m.disconnect(), 400);
  } else master?.disconnect();
  master = null;
}

function update() {
  const should = wanted && isSoundOn() && !paused && !document.hidden;
  if (should) start();
  else stop();
}

onSoundChange(() => update());
document.addEventListener('visibilitychange', update);
// Browsers only allow audio after a click or key press: try again on the first one.
const kick = () => {
  if (timer) {
    window.removeEventListener('pointerdown', kick);
    window.removeEventListener('keydown', kick);
  }
  update();
};
window.addEventListener('pointerdown', kick);
window.addEventListener('keydown', kick);
update();
