import type { DayContext } from '../types';
import { pixelAssetElement, pixelCanvas } from '../../lib/pixel';
import { fitBox, h, pick } from '../../lib/dom';
import { sfx } from '../../lib/sound';
import { load, save, KEYS } from '../../lib/storage';
import { FALLBACK } from './pieces';
import './day02.css';
import { withIcon } from '../../lib/icons';

const W = 1200;
const H = 660;

interface Piece {
  id: string;
  asset: string;
  w: number;
  h: number;
  slot: [number, number]; // centre when placed
  z: number;
  tray: [number, number]; // centre in the tray
}

// The snowman stands at x = 820. Pieces can be placed in any order.
const PIECES: Piece[] = [
  { id: 'bottom', asset: 'day02-ball-bottom', w: 260, h: 240, slot: [820, 520], z: 1, tray: [100, 90] },
  { id: 'middle', asset: 'day02-ball-middle', w: 200, h: 185, slot: [820, 345], z: 2, tray: [270, 90] },
  { id: 'head', asset: 'day02-head', w: 150, h: 140, slot: [820, 205], z: 3, tray: [100, 230] },
  { id: 'scarf', asset: 'day02-scarf', w: 190, h: 110, slot: [820, 285], z: 5, tray: [270, 230] },
  { id: 'hat', asset: 'day02-hat', w: 150, h: 120, slot: [820, 105], z: 7, tray: [100, 370] },
  { id: 'carrot', asset: 'day02-carrot', w: 90, h: 40, slot: [868, 215], z: 6, tray: [270, 370] },
  { id: 'button1', asset: 'day02-button', w: 36, h: 36, slot: [820, 332], z: 4, tray: [70, 510] },
  { id: 'button2', asset: 'day02-button', w: 36, h: 36, slot: [820, 373], z: 4, tray: [185, 510] },
  { id: 'button3', asset: 'day02-button', w: 36, h: 36, slot: [820, 414], z: 4, tray: [300, 510] },
];

const PRAISE = ['Great!', 'Perfect!', 'Brrr-illiant!', 'Snow good!', 'Yay!', 'Super!'];
const SNAP_DISTANCE = 150;
const PX = 10; // one art pixel = 10 design pixels

let cleanup: (() => void) | null = null;

export function mount(container: HTMLElement, ctx: DayContext) {
  const fit = fitBox(container, W, H);
  const box = fit.box;
  box.classList.add('day02');
  const placed = new Set(load<string[]>(KEYS.snowman, []).filter((id) => PIECES.some((p) => p.id === id)));

  box.append(backdrop());
  const ghosts = h('div', { class: 'ghosts' });
  box.append(ghosts);
  const bubble = h('div', { class: 'speech', 'aria-live': 'polite' });
  const again = h('button', { class: 'btn primary', type: 'button', }, withIcon('smile', 'Say something else!'));
  const reset = h('button', { class: 'btn', type: 'button', }, withIcon('snowman', 'Build again'));
  const actions = h('div', { class: 'day02-actions' }, [again, reset]);
  box.append(bubble, actions);

  const els = new Map<string, HTMLElement>();
  const trayScale = (p: Piece) => Math.min(1, 140 / p.w, 110 / p.h) * (p.id.startsWith('button') ? 2 : 1);

  function place(el: HTMLElement, p: Piece, x: number, y: number, scale: number) {
    el.style.left = `${x - p.w / 2}px`;
    el.style.top = `${y - p.h / 2}px`;
    el.style.transform = `scale(${scale})`;
  }

  function home(p: Piece) {
    const el = els.get(p.id)!;
    el.classList.add('settle');
    if (placed.has(p.id)) {
      place(el, p, p.slot[0], p.slot[1], 1);
      el.style.zIndex = String(10 + p.z);
      el.classList.add('placed');
    } else {
      place(el, p, p.tray[0], p.tray[1], trayScale(p));
      el.style.zIndex = '30';
      el.classList.remove('placed');
    }
  }

  for (const p of PIECES) {
    // Ghost outline showing where each piece goes.
    const ghost = ghostOutline(p);
    ghost.style.left = `${p.slot[0] - p.w / 2}px`;
    ghost.style.top = `${p.slot[1] - p.h / 2}px`;
    ghost.style.width = `${p.w}px`;
    ghost.style.height = `${p.h}px`;
    ghosts.appendChild(ghost);

    const el = h('div', { class: `piece piece-${p.id}`, role: 'button', tabindex: '0', 'aria-label': `Snowman ${p.id.replace(/\d/, '')}` });
    el.style.width = `${p.w}px`;
    el.style.height = `${p.h}px`;
    el.appendChild(pixelAssetElement(p.asset, FALLBACK[p.asset], p.w, p.h, PX));
    box.appendChild(el);
    els.set(p.id, el);
    home(p);

    let start: { x: number; y: number; px: number; py: number } | null = null;
    let moved = false;

    el.addEventListener('pointerdown', (e) => {
      if (placed.has(p.id)) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      const pt = fit.toLocal(e);
      start = { x: pt.x, y: pt.y, px: p.tray[0], py: p.tray[1] };
      moved = false;
      el.classList.remove('settle');
      el.classList.add('dragging');
      el.style.zIndex = '60';
      sfx.click();
    });
    el.addEventListener('pointermove', (e) => {
      if (!start) return;
      const pt = fit.toLocal(e);
      const dx = pt.x - start.x;
      const dy = pt.y - start.y;
      if (Math.hypot(dx, dy) > 8) moved = true;
      const scale = moved ? 1 : trayScale(p);
      place(el, p, start.px + dx, start.py + dy, scale);
    });
    const finish = (e: PointerEvent) => {
      if (!start) return;
      const pt = fit.toLocal(e);
      const x = start.px + (pt.x - start.x);
      const y = start.py + (pt.y - start.y);
      start = null;
      el.classList.remove('dragging');
      // A click (no drag) sends the piece straight to its spot: easy for small hands.
      if (!moved || Math.hypot(x - p.slot[0], y - p.slot[1]) < SNAP_DISTANCE) snap(p);
      else home(p);
    };
    el.addEventListener('pointerup', finish);
    el.addEventListener('pointercancel', finish);
    el.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && !placed.has(p.id)) {
        e.preventDefault();
        snap(p);
      }
    });
  }

  function praise(p: Piece) {
    const el = h('div', { class: 'praise', text: pick(PRAISE) });
    el.style.left = `${p.slot[0]}px`;
    el.style.top = `${p.slot[1] - p.h / 2 - 20}px`;
    box.appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }

  function snap(p: Piece) {
    placed.add(p.id);
    save(KEYS.snowman, [...placed]);
    home(p);
    sfx.pop();
    praise(p);
    update(true);
  }

  let lastLine = '';
  function talk() {
    const lines = ctx.content.snowmanLines.filter((l) => l !== lastLine);
    lastLine = pick(lines);
    bubble.textContent = lastLine;
    bubble.classList.remove('show');
    void bubble.offsetWidth;
    bubble.classList.add('show');
    sfx.silly();
    ctx.say(lastLine);
  }

  function update(justPlaced: boolean) {
    const done = placed.size === PIECES.length;
    box.classList.toggle('done', done);
    actions.hidden = !done;
    if (!done) bubble.classList.remove('show');
    if (done && justPlaced) {
      setTimeout(() => {
        sfx.win();
        talk();
        ctx.complete();
      }, 450);
    } else if (done) {
      talk();
      ctx.complete();
    }
  }

  again.addEventListener('click', talk);
  reset.addEventListener('click', () => {
    placed.clear();
    save(KEYS.snowman, []);
    PIECES.forEach(home);
    sfx.click();
    update(false);
  });

  update(false);
  cleanup = () => fit.destroy();
}

/** Night sky, the tray, and a snowy hill, all in chunky pixels. */
function backdrop(): HTMLCanvasElement {
  const w = W / PX;
  const hh = H / PX;
  const c = pixelCanvas(w, hh, 'day02-bg');
  const g = c.getContext('2d')!;
  const bands = ['#132a1c', '#173222', '#1d3b28', '#234a30', '#2d5a3a'];
  bands.forEach((col, i) => {
    g.fillStyle = col;
    g.fillRect(0, Math.floor((i * hh) / bands.length), w, Math.ceil(hh / bands.length) + 1);
  });
  for (let i = 0; i < 40; i++) {
    g.fillStyle = i % 4 ? '#f6eedd' : '#edc76a';
    g.fillRect(Math.floor(70 + Math.random() * (w - 70)), Math.floor(Math.random() * 60), 1, 1);
  }
  // Tray: a darker box with a dashed border.
  g.fillStyle = '#0e201766';
  g.fillRect(3, 3, 59, hh - 6);
  g.fillStyle = '#f6eedd55';
  for (let x = 3; x < 62; x += 3) (g.fillRect(x, 3, 2, 1), g.fillRect(x, hh - 4, 2, 1));
  for (let y = 3; y < hh - 3; y += 3) (g.fillRect(3, y, 1, 2), g.fillRect(61, y, 1, 2));
  // Snowy hill.
  for (let x = 64; x < w; x++) {
    const t = (x - 64) / (w - 64);
    const top = Math.round(hh - 18 + 7 * (2 * t - 1.1) ** 2);
    g.fillStyle = '#efe3c8';
    g.fillRect(x, top, 1, hh - top);
    g.fillStyle = '#f6eedd';
    g.fillRect(x, top + 2, 1, hh - top);
  }
  return c;
}

/** Dashed pixel outline showing where a piece goes. */
function ghostOutline(p: Piece): HTMLElement {
  const w = Math.round(p.w / PX);
  const hh = Math.round(p.h / PX);
  const c = pixelCanvas(w, hh, `ghost ghost-${p.id}`);
  const g = c.getContext('2d')!;
  g.fillStyle = '#f6eedd66';
  const round = ['bottom', 'middle', 'head'].includes(p.id) || p.id.startsWith('button');
  const seen = new Set<string>();
  const steps = (w + hh) * 4;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    let x: number;
    let y: number;
    if (round) {
      x = Math.round((w - 1) / 2 + Math.cos(a) * ((w - 1) / 2));
      y = Math.round((hh - 1) / 2 + Math.sin(a) * ((hh - 1) / 2));
    } else {
      // Walk around the rectangle.
      const per = 2 * (w + hh);
      let d = (i / steps) * per;
      if (d < w) (x = d), (y = 0);
      else if ((d -= w) < hh) (x = w - 1), (y = d);
      else if ((d -= hh) < w) (x = w - 1 - d), (y = hh - 1);
      else (x = 0), (y = hh - 1 - (d - w));
      x = Math.round(x);
      y = Math.round(y);
    }
    const k = `${x},${y}`;
    if (seen.has(k)) continue;
    seen.add(k);
    if (seen.size % 3 !== 0) g.fillRect(x, y, 1, 1);
  }
  return c;
}

export function unmount() {
  cleanup?.();
  cleanup = null;
}
