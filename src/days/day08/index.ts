import type { DayContext } from '../types';
import { fitBox, h, pick } from '../../lib/dom';
import { audio, isSoundOn, note, onSoundChange, setSoundOn, sfx } from '../../lib/sound';
import { toast } from '../../lib/ui';
import { SONG } from './song';
import { pixelArt } from '../../engine/sprites';
import { pixelCanvas } from '../../lib/pixel';
import './day08.css';
import { setLabel, withIcon } from '../../lib/icons';

// Eight bells, one per keyboard key, C major from middle C.
const KEYS = [
  { key: 'KeyA', label: 'A', note: 'C5', color: '#c3402e' },
  { key: 'KeyS', label: 'S', note: 'D5', color: '#e88a3a' },
  { key: 'KeyD', label: 'D', note: 'E5', color: '#edc76a' },
  { key: 'KeyF', label: 'F', note: 'F5', color: '#9cbf8a' },
  { key: 'KeyG', label: 'G', note: 'G5', color: '#6f9a63' },
  { key: 'KeyH', label: 'H', note: 'A5', color: '#9fd3e6' },
  { key: 'KeyJ', label: 'J', note: 'B5', color: '#b58cff' },
  { key: 'KeyK', label: 'K', note: 'C6', color: '#f3c9c0' },
];
const CHEERS = ['Ding!', 'Yes!', 'Jingly!', 'Nice!', 'Ring-a-ding!'];

/** A bell: a few inharmonic sine partials that ring and fade. */
function bell(freq: number) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  const out = a.createGain();
  out.gain.value = 0.22;
  out.connect(a.destination);
  for (const [ratio, vol, decay] of [[1, 0.6, 1.6], [2, 0.25, 1.1], [2.76, 0.16, 0.8], [5.4, 0.08, 0.4]]) {
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = 'sine';
    o.frequency.value = freq * ratio;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + decay + 0.05);
  }
}

let cleanup: (() => void) | null = null;

/** A little pixel bell in the key's colour, with a shine and a clapper. */
function bellIcon(color: string, cls: string): HTMLCanvasElement {
  const c = pixelCanvas(14, 15, `bell ${cls}`);
  c.setAttribute('aria-hidden', 'true');
  pixelArt(
    [
      '......kk......',
      '.....kddk.....',
      '....kccccck...',
      '...kcwccccck..',
      '...kcwcccccck.',
      '..kcwccccccck.',
      '..kcccccccccck',
      '..kcccccccccck',
      '.kccccccccccck',
      '.kccccccccccck',
      'kccccccccccccck',
      'kddddddddddddk',
      '.kkkkkkkkkkkkk',
      '......kyk.....',
      '.......k......',
    ].map((r) => r.padEnd(14, '.').slice(0, 14)),
    { k: '#2b2218', c: color, d: '#00000044', w: '#ffffffaa', y: '#edc76a' },
  )(c.getContext('2d')!, 14, 15);
  return c;
}

export function mount(container: HTMLElement, ctx: DayContext) {
  const fit = fitBox(container, 1200, 640);
  const box = fit.box;
  box.classList.add('day08');

  let mode: 'song' | 'free' = 'song';
  let pos = 0;
  let demo = 0; // timer id while "Play it for me" runs

  const lyric = h('div', { class: 'lyric', 'aria-live': 'polite' });
  const songBtn = h('button', { class: 'btn', type: 'button', }, withIcon('note', 'Jingle Bells'));
  const freeBtn = h('button', { class: 'btn', type: 'button', }, withIcon('bell', 'Free play'));
  const demoBtn = h('button', { class: 'btn', type: 'button', }, withIcon('play', 'Play it for me'));
  const restart = h('button', { class: 'btn', type: 'button', }, withIcon('again', 'Start again'));
  const soundNote = h('div', { class: 'sound-note' }, [
    h('span', { text: 'Bells need sound!' }),
    h('button', { class: 'btn primary', type: 'button', }, withIcon('soundOn', 'Turn sound on')),
  ]);
  soundNote.querySelector('button')!.addEventListener('click', () => setSoundOn(true));

  const keyEls = KEYS.map((k, i) => {
    const el = h('button', { class: 'bell-key', type: 'button', 'aria-label': `${k.note[0]} bell, key ${k.label}` }, [
      // A plain bell most of the time; the coloured one shows when it's next or pressed.
      bellIcon('#ddd5c6', 'bell-plain'),
      bellIcon(k.color, 'bell-color'),
      h('span', { class: 'key-letter', text: k.label }),
    ]);
    el.style.setProperty('--c', k.color);
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      press(i);
    });
    return el;
  });

  box.append(
    h('div', { class: 'day08-top' }, [h('div', { class: 'tool-row modes' }, [songBtn, freeBtn, demoBtn, restart]), soundNote]),
    lyric,
    h('div', { class: 'keyboard' }, [
      ...keyEls,
      // Black keys, just for looks, where a piano has them (C#, D#, F#, G#, A#).
      ...[0, 1, 3, 4, 5].map((i) => {
        const b = h('div', { class: 'black-key' });
        b.style.setProperty('--at', String(i + 1));
        return b;
      }),
    ]),
  );

  function paint() {
    songBtn.setAttribute('aria-pressed', String(mode === 'song'));
    freeBtn.setAttribute('aria-pressed', String(mode === 'free'));
    demoBtn.hidden = mode !== 'song';
    restart.hidden = mode !== 'song';
    soundNote.hidden = isSoundOn();
    const next = mode === 'song' && pos < SONG.length ? KEYS.findIndex((k) => k.note === SONG[pos][0]) : -1;
    keyEls.forEach((el, i) => el.classList.toggle('next', i === next));
    if (mode === 'free') {
      lyric.innerHTML = '<span class="free">Play anything you like! 🔔</span>';
      return;
    }
    // Show the current line of the song with the next word highlighted.
    const lineStart = SONG.findLastIndex((n, i) => i <= Math.min(pos, SONG.length - 1) && n[2]);
    let end = SONG.findIndex((n, i) => i > lineStart && n[2]);
    if (end < 0) end = SONG.length;
    lyric.replaceChildren(
      ...SONG.slice(lineStart, end).map(([, word], j) => {
        const i = lineStart + j;
        return h('span', { class: `${i < pos ? 'sung' : i === pos ? 'now' : ''}${word.endsWith('-') ? ' join' : ''}`, text: word });
      }),
    );
    if (pos >= SONG.length) lyric.innerHTML = '<span class="now">Hooray! You played Jingle Bells! 🎉</span>';
  }

  const ringTimers = new Map<number, number>();

  /** Shows a key pressed for a moment (while its bell swings), then lets it back up. */
  function flash(i: number) {
    const el = keyEls[i];
    el.classList.remove('ring');
    void el.offsetWidth;
    el.classList.add('ring');
    clearTimeout(ringTimers.get(i));
    ringTimers.set(i, window.setTimeout(() => el.classList.remove('ring'), 600));
  }

  function press(i: number) {
    if (demo) stopDemo();
    bell(note(KEYS[i].note));
    flash(i);
    if (mode !== 'song' || pos >= SONG.length) return;
    if (KEYS[i].note === SONG[pos][0]) {
      pos++;
      if (pos === SONG.length) finish();
      else if (pos % 11 === 0) toast(pick(CHEERS), box);
    } else {
      // No wrong notes, just a nudge towards the glowing bell.
      const next = keyEls[KEYS.findIndex((k) => k.note === SONG[pos][0])];
      next.classList.remove('nudge');
      void next.offsetWidth;
      next.classList.add('nudge');
    }
    paint();
  }

  function finish() {
    setTimeout(() => {
      sfx.win();
      toast('You played Jingle Bells! 🔔', box);
      ctx.complete();
    }, 500);
  }

  function stopDemo() {
    clearTimeout(demo);
    demo = 0;
    setLabel(demoBtn, 'play', 'Play it for me');
    pos = 0;
    paint();
  }

  demoBtn.addEventListener('click', () => {
    if (demo) return stopDemo();
    if (!isSoundOn()) setSoundOn(true);
    setLabel(demoBtn, 'stop', 'Stop');
    pos = 0;
    const step = () => {
      if (pos >= SONG.length) {
        stopDemo();
        return;
      }
      const [n, , , beats] = SONG[pos];
      const i = KEYS.findIndex((k) => k.note === n);
      bell(note(n));
      flash(i);
      pos++;
      paint();
      demo = window.setTimeout(step, 280 * (beats ?? 1));
    };
    step();
  });
  songBtn.addEventListener('click', () => {
    if (demo) stopDemo();
    mode = 'song';
    pos = 0;
    sfx.click();
    paint();
  });
  freeBtn.addEventListener('click', () => {
    if (demo) stopDemo();
    mode = 'free';
    sfx.click();
    paint();
  });
  restart.addEventListener('click', () => {
    if (demo) stopDemo();
    pos = 0;
    paint();
  });

  const onKey = (e: KeyboardEvent) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const i = KEYS.findIndex((k) => k.key === e.code);
    if (i < 0) return;
    e.preventDefault();
    press(i);
  };
  window.addEventListener('keydown', onKey);
  const offSound = onSoundChange(paint);

  paint();
  cleanup = () => {
    clearTimeout(demo);
    window.removeEventListener('keydown', onKey);
    offSound();
    fit.destroy();
  };
}

export function unmount() {
  cleanup?.();
  cleanup = null;
}
