// Day 11: Spelling Presents. Spell a Christmas word by clicking letter tiles (or
// typing); each word spelled wraps a present.
import type { DayContext } from '../types';
import { fitBox, h, pick } from '../../lib/dom';
import { sfx } from '../../lib/sound';
import { speak } from '../../lib/speech';
import { load, save } from '../../lib/storage';
import { icon, setLabel, withIcon } from '../../lib/icons';
import { picture } from './sprites';
import './day11.css';

type Mode = 'easy' | 'tricky';
const MODE_KEY = 'day11.mode';
const ALPHABET = 'ABCDEFGHIJKLMNOPRSTUWY';

let cleanup: (() => void) | null = null;

const shuffle = <T>(list: T[]): T[] => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export function mount(container: HTMLElement, ctx: DayContext) {
  const text = ctx.content.spelling;
  let mode: Mode = load<Mode>(MODE_KEY, 'easy') === 'tricky' ? 'tricky' : 'easy';
  let words: string[] = [];
  let index = 0;
  let filled = 0;
  let busy = false;
  const timers: number[] = [];
  const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));

  const fit = fitBox(container, 1200, 660);
  const box = fit.box;
  box.classList.add('day11');

  // Top bar: easy / tricky, and a row of presents to wrap.
  const easyBtn = h('button', { class: 'btn', type: 'button', text: 'Easy' });
  const trickyBtn = h('button', { class: 'btn', type: 'button', text: 'Tricky' });
  const presents = h('div', { class: 'spell-presents', 'aria-label': 'Presents wrapped' });
  const bar = h('div', { class: 'spell-bar' }, [h('div', { class: 'spell-modes' }, [easyBtn, trickyBtn]), presents]);

  // The puzzle: picture, letter boxes, letter tiles.
  const pic = h('div', { class: 'spell-pic' });
  const slots = h('div', { class: 'spell-slots' });
  const tiles = h('div', { class: 'spell-tiles' });
  const cheer = h('div', { class: 'spell-cheer', role: 'status' });
  const hear = h('button', { class: 'btn', type: 'button' }, withIcon('soundOn', 'Hear it'));
  const hint = h('button', { class: 'btn', type: 'button' }, withIcon('sparkle', 'Hint'));
  const puzzle = h('div', { class: 'spell-puzzle' }, [pic, slots, tiles, h('div', { class: 'spell-tools' }, [hear, hint]), cheer]);

  // The end of a round.
  const endTitle = h('h2', { class: 'spell-end-title' });
  const endWords = h('div', { class: 'spell-end-words' });
  const again = h('button', { class: 'btn primary big', type: 'button' }, withIcon('again', 'Play again'));
  const end = h('div', { class: 'spell-end' }, [endTitle, endWords, again]);
  end.hidden = true;

  box.append(h('div', { class: 'spell-stage' }, [bar, puzzle, end]));

  const word = () => words[index];

  function startRound() {
    const pool = shuffle(mode === 'easy' ? text.easy : text.tricky);
    words = pool.slice(0, Math.min(text.roundSize, pool.length));
    index = 0;
    easyBtn.setAttribute('aria-pressed', String(mode === 'easy'));
    trickyBtn.setAttribute('aria-pressed', String(mode === 'tricky'));
    presents.replaceChildren(...words.map(() => h('span', { class: 'spell-present' }, [icon('gift')])));
    end.hidden = true;
    puzzle.hidden = false;
    showWord();
  }

  function showWord() {
    const w = word();
    filled = 0;
    busy = false;
    cheer.textContent = '';
    const c = picture(w);
    c.className = 'pixel';
    pic.replaceChildren(c);
    pic.classList.remove('hop');
    slots.replaceChildren(
      ...[...w].map((ch) => h('span', { class: 'spell-slot' }, [h('span', { class: 'ghost', text: mode === 'easy' ? ch : '' })])),
    );
    // The word's letters plus a few decoys that aren't in it.
    const decoys = shuffle([...ALPHABET].filter((ch) => !w.includes(ch))).slice(0, mode === 'easy' ? 1 : 3);
    tiles.replaceChildren(
      ...shuffle([...w, ...decoys]).map((ch) => {
        const t = h('button', { class: 'spell-tile', type: 'button', text: ch, 'aria-label': `Letter ${ch}` });
        t.addEventListener('click', () => tryLetter(ch, t));
        return t;
      }),
    );
  }

  function tryLetter(ch: string, tile?: HTMLButtonElement) {
    if (busy) return;
    const w = word();
    const t = tile ?? [...tiles.querySelectorAll<HTMLButtonElement>('.spell-tile:not([disabled])')].find((b) => b.textContent === ch);
    if (ch !== w[filled]) {
      if (t) {
        t.classList.remove('shake');
        void t.offsetWidth;
        t.classList.add('shake');
      }
      sfx.bump();
      return;
    }
    // The right letter: use a matching tile, even if a different one was clicked.
    const use = t && !t.disabled ? t : [...tiles.querySelectorAll<HTMLButtonElement>('.spell-tile:not([disabled])')].find((b) => b.textContent === ch);
    if (use) use.disabled = true;
    tiles.querySelectorAll('.wiggle').forEach((b) => b.classList.remove('wiggle'));
    const slot = slots.children[filled] as HTMLElement;
    slot.replaceChildren(h('span', { class: 'letter', text: ch }));
    slot.classList.add('done');
    sfx.plink(filled);
    filled++;
    if (filled === w.length) wordDone();
  }

  function wordDone() {
    busy = true;
    const line = pick(text.cheers);
    cheer.textContent = `${word()}! ${line}`;
    pic.classList.add('hop');
    sfx.chime();
    ctx.say(`${word()}! ${line}`);
    presents.children[index]?.classList.add('wrapped');
    later(() => {
      index++;
      if (index < words.length) showWord();
      else roundDone();
    }, 1600);
  }

  function roundDone() {
    puzzle.hidden = true;
    end.hidden = false;
    endTitle.textContent = text.done.replace('{n}', String(words.length));
    endWords.replaceChildren(
      ...words.map((w) => {
        const c = picture(w);
        c.className = 'pixel';
        return h('div', { class: 'spell-end-word' }, [c, h('span', { text: w })]);
      }),
    );
    sfx.win();
    ctx.say(endTitle.textContent);
    ctx.complete();
  }

  function setMode(m: Mode) {
    if (m === mode) return;
    mode = m;
    save(MODE_KEY, mode);
    sfx.click();
    startRound();
  }

  easyBtn.addEventListener('click', () => setMode('easy'));
  trickyBtn.addEventListener('click', () => setMode('tricky'));
  again.addEventListener('click', () => {
    sfx.start();
    startRound();
  });
  // "Hear it" reads the word aloud even with sound off: a grown-up or child pressed it on purpose.
  hear.addEventListener('click', () => speak(word().toLowerCase()));
  hint.addEventListener('click', () => {
    const next = word()[filled];
    const t = [...tiles.querySelectorAll<HTMLButtonElement>('.spell-tile:not([disabled])')].find((b) => b.textContent === next);
    if (!t) return;
    t.classList.remove('wiggle');
    void t.offsetWidth;
    t.classList.add('wiggle');
    sfx.pop();
  });

  // Typing works too.
  const onKey = (e: KeyboardEvent) => {
    if (puzzle.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!/^[a-z]$/i.test(e.key)) return;
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    e.preventDefault();
    tryLetter(e.key.toUpperCase());
  };
  window.addEventListener('keydown', onKey);

  setLabel(hear, 'soundOn', 'Hear it');
  startRound();

  cleanup = () => {
    window.removeEventListener('keydown', onKey);
    timers.forEach((t) => clearTimeout(t));
    fit.destroy();
  };
}

export function unmount() {
  cleanup?.();
  cleanup = null;
}
