// Day 11: Spelling Presents (ages 7-10). Fill the boxes with letter tiles (or the keyboard)
// at your own pace, change your mind any time, then press Check. Nothing is timed
// and nothing is marked until Check. A right word gets confetti and wraps a present.
import type { DayContext } from '../types';
import { fitBox, h, pick } from '../../lib/dom';
import { sfx } from '../../lib/sound';
import { speak } from '../../lib/speech';
import { load, save } from '../../lib/storage';
import { icon, withIcon } from '../../lib/icons';
import { confetti } from '../../lib/confetti';
import { picture } from './sprites';
import './day11.css';

type Level = 'easy' | 'tricky';
type Theme = 'christmas' | 'everyday';
type Phase = 'spelling' | 'checking' | 'right';
const LEVEL_KEY = 'day11.mode';
const THEME_KEY = 'day11.theme';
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

const restart = (el: Element, cls: string) => {
  el.classList.remove(cls);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(cls);
};

export function mount(container: HTMLElement, ctx: DayContext) {
  const text = ctx.content.spelling;
  let level: Level = load<Level>(LEVEL_KEY, 'easy') === 'tricky' ? 'tricky' : 'easy';
  let theme: Theme = load<Theme>(THEME_KEY, 'christmas') === 'everyday' ? 'everyday' : 'christmas';
  let words: string[] = [];
  let index = 0;
  let placed: (HTMLButtonElement | null)[] = [];
  let phase: Phase = 'spelling';
  const timers: number[] = [];
  const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));
  let stopConfetti: (() => void) | null = null;

  const fit = fitBox(container, 1200, 660);
  const box = fit.box;
  box.classList.add('day11');

  // Top bar: level, the Christmas words switch, and the presents to wrap.
  const easyBtn = h('button', { class: 'btn', type: 'button', text: 'Easy' });
  const trickyBtn = h('button', { class: 'btn', type: 'button', text: 'Tricky' });
  const themeSwitch = h('button', { class: 'spell-switch', type: 'button', role: 'switch' }, [
    h('span', { class: 'track' }, [h('span', { class: 'knob' })]),
    h('span', { class: 'label', text: 'Christmas words' }),
  ]);
  const presents = h('div', { class: 'spell-presents', 'aria-label': 'Presents wrapped' });
  const bar = h('div', { class: 'spell-bar' }, [h('div', { class: 'spell-modes' }, [easyBtn, trickyBtn, themeSwitch]), presents]);

  // The puzzle: picture, letter boxes, letter tiles, buttons.
  const pic = h('div', { class: 'spell-pic' });
  const slots = h('div', { class: 'spell-slots' });
  const tiles = h('div', { class: 'spell-tiles' });
  const cheer = h('div', { class: 'spell-cheer', role: 'status' });
  const hear = h('button', { class: 'btn', type: 'button' }, withIcon('soundOn', 'Hear it'));
  const hint = h('button', { class: 'btn', type: 'button' }, withIcon('sparkle', 'Hint'));
  const erase = h('button', { class: 'btn', type: 'button' }, withIcon('undo', 'Erase'));
  const check = h('button', { class: 'btn primary spell-check', type: 'button', text: 'Check' });
  const next = h('button', { class: 'btn primary spell-check', type: 'button', text: 'Next word' });
  const puzzle = h('div', { class: 'spell-puzzle' }, [pic, slots, tiles, h('div', { class: 'spell-tools' }, [hear, hint, erase, check, next]), cheer]);

  // The end of a round.
  const endTitle = h('h2', { class: 'spell-end-title' });
  const endWords = h('div', { class: 'spell-end-words' });
  const again = h('button', { class: 'btn primary big', type: 'button' }, withIcon('again', 'Play again'));
  const end = h('div', { class: 'spell-end' }, [endTitle, endWords, again]);
  end.hidden = true;

  const stage = h('div', { class: 'spell-stage' }, [bar, puzzle, end]);
  box.append(stage);

  const word = () => words[index];
  const liveTiles = () => [...tiles.querySelectorAll<HTMLButtonElement>('.spell-tile:not([disabled])')];
  const slotEl = (i: number) => slots.children[i] as HTMLButtonElement;

  function startRound() {
    stopConfetti?.();
    const pool = shuffle(text[theme][level]);
    words = pool.slice(0, Math.min(text.roundSize, pool.length));
    index = 0;
    easyBtn.setAttribute('aria-pressed', String(level === 'easy'));
    trickyBtn.setAttribute('aria-pressed', String(level === 'tricky'));
    themeSwitch.setAttribute('aria-checked', String(theme === 'christmas'));
    presents.replaceChildren(...words.map(() => h('span', { class: 'spell-present' }, [icon('gift')])));
    end.hidden = true;
    puzzle.hidden = false;
    showWord();
  }

  function showWord() {
    const w = word();
    phase = 'spelling';
    placed = [...w].map(() => null);
    cheer.textContent = '';
    cheer.classList.remove('big');
    const c = picture(w);
    c.className = 'pixel';
    pic.replaceChildren(c);
    pic.classList.remove('hop');
    tiles.classList.remove('done');
    // Long words get smaller boxes and tiles so they fit on one screen.
    puzzle.classList.toggle('long', w.length >= 8);
    puzzle.classList.toggle('longer', w.length >= 10);
    slots.replaceChildren(
      ...[...w].map((_, i) => {
        const s = h('button', { class: 'spell-slot', type: 'button', 'aria-label': `Box ${i + 1}, empty` });
        s.addEventListener('click', () => removeAt(i));
        return s;
      }),
    );
    // The word's letters plus a few decoys that aren't in it.
    const decoys = shuffle([...ALPHABET].filter((ch) => !w.includes(ch))).slice(0, level === 'easy' ? 2 : 3);
    tiles.replaceChildren(
      ...shuffle([...w, ...decoys]).map((ch) => {
        const t = h('button', { class: 'spell-tile', type: 'button', text: ch, 'aria-label': `Letter ${ch}` });
        t.addEventListener('click', () => place(t));
        return t;
      }),
    );
    [...w].forEach((_, i) => renderSlot(i));
    check.hidden = false;
    next.hidden = true;
    updateButtons();
  }

  function renderSlot(i: number) {
    const s = slotEl(i);
    const t = placed[i];
    if (t) {
      s.replaceChildren(h('span', { class: 'letter', text: t.textContent ?? '' }));
      s.setAttribute('aria-label', `Box ${i + 1}, ${t.textContent}. Click to take it back`);
      s.classList.add('filled');
    } else {
      s.replaceChildren(h('span', { class: 'ghost', text: level === 'easy' && i === 0 ? word()[0] : '' }));
      s.setAttribute('aria-label', `Box ${i + 1}, empty`);
      s.classList.remove('filled', 'ok');
    }
  }

  function updateButtons() {
    const full = !placed.includes(null);
    check.disabled = !full || phase !== 'spelling';
    check.classList.toggle('ready', full && phase === 'spelling');
    erase.disabled = !placed.some(Boolean) || phase !== 'spelling';
    hint.disabled = phase !== 'spelling';
  }

  function place(t: HTMLButtonElement) {
    if (phase !== 'spelling' || t.disabled) return;
    const i = placed.indexOf(null);
    if (i < 0) return;
    placed[i] = t;
    t.disabled = true;
    slotEl(i).classList.remove('wrong');
    tiles.querySelectorAll('.wiggle').forEach((b) => b.classList.remove('wiggle'));
    renderSlot(i);
    sfx.plink(i);
    updateButtons();
  }

  function removeAt(i: number, quiet = false) {
    if (phase !== 'spelling' && !quiet) return;
    const t = placed[i];
    if (!t) return;
    t.disabled = false;
    placed[i] = null;
    renderSlot(i);
    if (!quiet) sfx.click();
    updateButtons();
  }

  function eraseLast() {
    for (let i = placed.length - 1; i >= 0; i--) {
      if (placed[i]) return removeAt(i);
    }
  }

  function doCheck() {
    if (phase !== 'spelling' || placed.includes(null)) return;
    const w = word();
    const wrong = placed.map((t, i) => t!.textContent !== w[i]);
    if (!wrong.includes(true)) return celebrate();
    // Not yet: keep the right letters, send the others back to the tiles.
    phase = 'checking';
    updateButtons();
    wrong.forEach((bad, i) => slotEl(i).classList.toggle(bad ? 'wrong' : 'ok', true));
    cheer.textContent = pick(text.tryAgain);
    sfx.bump();
    later(() => {
      phase = 'spelling';
      wrong.forEach((bad, i) => bad && removeAt(i, true));
      updateButtons();
    }, 1200);
  }

  function celebrate() {
    phase = 'right';
    updateButtons();
    const w = word();
    const line = pick(text.cheers);
    cheer.textContent = `${w}! ${line}`;
    cheer.classList.add('big');
    [...slots.children].forEach((s, i) => {
      s.classList.remove('wrong');
      s.classList.add('ok', 'win');
      (s as HTMLElement).style.animationDelay = `${i * 70}ms`;
    });
    restart(pic, 'hop');
    tiles.classList.add('done');
    presents.children[index]?.classList.add('wrapped');
    sfx.win();
    ctx.say(`${w}! ${line}`);
    if (!ctx.reducedMotion) {
      stopConfetti?.();
      const r = slots.getBoundingClientRect();
      const s = stage.getBoundingClientRect();
      const scale = s.width / stage.offsetWidth || 1;
      stopConfetti = confetti(stage, { x: (r.left + r.width / 2 - s.left) / scale, y: (r.top - s.top) / scale });
    }
    check.hidden = true;
    next.hidden = false;
    next.textContent = index === words.length - 1 ? 'See my presents' : 'Next word';
    next.focus({ preventScroll: true });
  }

  function goNext() {
    if (phase !== 'right') return;
    sfx.click();
    index++;
    if (index < words.length) showWord();
    else roundDone();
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
    sfx.chime();
    ctx.say(endTitle.textContent);
    if (!ctx.reducedMotion) {
      stopConfetti?.();
      stopConfetti = confetti(stage, { x: stage.offsetWidth / 2, y: stage.offsetHeight * 0.6 }, 220);
    }
    ctx.complete();
  }

  function setLevel(l: Level) {
    if (l === level) return;
    level = l;
    save(LEVEL_KEY, level);
    sfx.click();
    startRound();
  }

  easyBtn.addEventListener('click', () => setLevel('easy'));
  trickyBtn.addEventListener('click', () => setLevel('tricky'));
  themeSwitch.addEventListener('click', () => {
    theme = theme === 'christmas' ? 'everyday' : 'christmas';
    save(THEME_KEY, theme);
    sfx.click();
    startRound();
  });
  again.addEventListener('click', () => {
    sfx.start();
    startRound();
  });
  check.addEventListener('click', doCheck);
  next.addEventListener('click', goNext);
  erase.addEventListener('click', eraseLast);
  // "Hear it" reads the word aloud even with sound off: someone pressed it on purpose.
  hear.addEventListener('click', () => speak(word().toLowerCase()));
  hint.addEventListener('click', () => {
    if (phase !== 'spelling') return;
    const w = word();
    const i = placed.findIndex((t, k) => !t || t.textContent !== w[k]);
    if (i < 0) return;
    // A wrong letter in the way: wiggle its box so it can be taken back.
    if (placed[i]) {
      restart(slotEl(i), 'wiggle');
    } else {
      const t = liveTiles().find((b) => b.textContent === w[i]);
      if (t) restart(t, 'wiggle');
      else {
        // The letter it needs is sitting in a wrong box: wiggle that box.
        const k = placed.findIndex((p, j) => p && p.textContent === w[i] && w[j] !== w[i]);
        if (k >= 0) restart(slotEl(k), 'wiggle');
      }
    }
    sfx.pop();
  });

  // The keyboard works too: letters, Backspace to erase, Enter to check.
  const onKey = (e: KeyboardEvent) => {
    if (puzzle.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    if (e.key === 'Backspace') {
      e.preventDefault();
      if (phase === 'spelling') eraseLast();
      return;
    }
    if (e.key === 'Enter') {
      if (target?.tagName === 'BUTTON') return; // the button handles its own Enter
      e.preventDefault();
      if (phase === 'right') goNext();
      else doCheck();
      return;
    }
    if (!/^[a-z]$/i.test(e.key)) return;
    e.preventDefault();
    const t = liveTiles().find((b) => b.textContent === e.key.toUpperCase());
    if (t) place(t);
  };
  window.addEventListener('keydown', onKey);

  startRound();

  cleanup = () => {
    window.removeEventListener('keydown', onKey);
    timers.forEach((t) => clearTimeout(t));
    stopConfetti?.();
    fit.destroy();
  };
}

export function unmount() {
  cleanup?.();
  cleanup = null;
}
