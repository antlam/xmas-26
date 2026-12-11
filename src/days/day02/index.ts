// Day 2: Build a Snowman, inside a snowglobe. Flat pixel art, no outlines.
import type { DayContext } from '../types';
import { fitBox, h, pick } from '../../lib/dom';
import { sfx } from '../../lib/sound';
import { load, save, KEYS } from '../../lib/storage';
import { SNOW, disc, gridCanvas, mosaic, rng } from '../../lib/flat';

// Inside the glass: icy blues a shade deeper than the room, so the white snowman stands out.
const GLASS = ['#b9daee', '#c3e0f1', '#aed3ea', '#cbe5f3', '#b4d7ec'];
import { CORE, GLOBE, PAL, PIECES, PX, TRAY, type Piece } from './pieces';
import './day02.css';
import { withIcon } from '../../lib/icons';

const W = 1200;
const H = 660;
const ART_W = Math.ceil(W / PX);
const ART_H = Math.ceil(H / PX);

let cleanup: (() => void) | null = null;

type Spot = [number, number]; // top-left, in art pixels
const size = (p: Piece) => ({ w: p.rows[0].length * PX, h: p.rows.length * PX });
const trayRight = (TRAY.x + TRAY.w) * PX;

/** The inside of the glass, as rows of art pixels: [row, first col, last col]. */
const GLASS_ROWS: [number, number, number][] = [];
{
  const { cx, cy, r } = GLOBE;
  const rr = (r - 1) ** 2; // inside the pale glass rim
  for (let y = 0; y < 64; y++) {
    const xs: number[] = [];
    for (let x = 0; x < 128; x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= rr) xs.push(x);
    if (xs.length) GLASS_ROWS.push([y, xs[0], xs[xs.length - 1]]);
  }
}
/** Is the art pixel (x, y) inside the glass? */
const inGlass = (x: number, y: number) => GLASS_ROWS.some(([row, a, b]) => row === Math.floor(y) && x >= a && x < b + 1);

/** A stepped clip outline of the glass, relative to a piece whose top-left is at art (ax, ay). */
function glassClip(ax: number, ay: number) {
  const pt = (x: number, y: number) => `${(x - ax) * PX}px ${(y - ay) * PX}px`;
  const right = GLASS_ROWS.flatMap(([y, , b]) => [pt(b + 1, y), pt(b + 1, y + 1)]);
  const left = [...GLASS_ROWS].reverse().flatMap(([y, a]) => [pt(a, y + 1), pt(a, y)]);
  return `polygon(${[...right, ...left].join(', ')})`;
}

/** Saved positions; older saves were just a list of placed pieces. */
function loadSpots(): Map<string, Spot> {
  const raw = load<unknown>(KEYS.snowman, {});
  const spots = new Map<string, Spot>();
  if (Array.isArray(raw)) {
    for (const id of raw) {
      const p = PIECES.find((q) => q.id === id);
      if (p) spots.set(p.id, [...p.at]);
    }
  } else if (raw && typeof raw === 'object') {
    for (const [id, at] of Object.entries(raw as Record<string, unknown>)) {
      if (PIECES.some((q) => q.id === id) && Array.isArray(at) && at.length === 2 && at.every((n) => Number.isFinite(n))) spots.set(id, [at[0], at[1]]);
    }
  }
  return spots;
}

export function mount(container: HTMLElement, ctx: DayContext) {
  const fit = fitBox(container, W, H);
  const box = fit.box;
  box.classList.add('day02');
  // Where each placed piece sits. Pieces go anywhere, lined up on the pixel grid.
  const spots = loadSpots();
  const persist = () => save(KEYS.snowman, Object.fromEntries(spots));

  box.append(...backdrop());
  const lights = baseLights(ctx.reducedMotion);
  box.append(lights.el);
  const snow = snowfall(ctx.reducedMotion);
  box.append(snow.el, glassShine());
  const bubble = h('div', { class: 'speech', 'aria-live': 'polite', title: 'Click to close' });
  const again = h('button', { class: 'btn primary', type: 'button' }, withIcon('smile', 'Say something else!'));
  const reset = h('button', { class: 'btn', type: 'button' }, withIcon('snowman', 'Build again'));
  const shake = h('button', { class: 'btn', type: 'button' }, withIcon('snowflake', 'Shake the globe'));
  const actions = h('div', { class: 'day02-actions' }, [again, shake, reset]);
  box.append(bubble, actions);

  const els = new Map<string, HTMLElement>();
  const trayScale = (p: Piece) => {
    const s = size(p);
    // Tiny pieces show bigger in the tray; big ones shrink to fit their spot.
    return s.w <= 48 && s.h <= 48 ? 2 : Math.min(1, 100 / s.w, 92 / s.h);
  };

  /** Puts a piece's centre at (x, y). */
  function moveTo(el: HTMLElement, p: Piece, x: number, y: number, scale: number) {
    const s = size(p);
    el.style.left = `${x - s.w / 2}px`;
    el.style.top = `${y - s.h / 2}px`;
    el.style.transform = `scale(${scale})`;
  }

  function home(p: Piece) {
    const el = els.get(p.id)!;
    el.classList.add('settle');
    const at = spots.get(p.id);
    if (at) {
      el.style.left = `${at[0] * PX}px`;
      el.style.top = `${at[1] * PX}px`;
      el.style.transform = 'scale(1)';
      el.style.zIndex = String(10 + p.z);
      // Only the part inside the glass shows.
      el.style.clipPath = glassClip(at[0], at[1]);
      el.classList.add('placed');
    } else {
      moveTo(el, p, p.tray[0], p.tray[1], trayScale(p));
      el.style.zIndex = '30';
      el.style.clipPath = '';
      el.classList.remove('placed');
    }
  }

  /** The nearest grid spot for a piece whose top-left is at (left, top), kept on the stage. */
  function gridSpot(p: Piece, left: number, top: number): Spot {
    const s = size(p);
    const col = Math.round(left / PX);
    const row = Math.round(top / PX);
    return [
      Math.max(0, Math.min(Math.floor((W - s.w) / PX), col)),
      Math.max(0, Math.min(Math.floor((H - s.h) / PX), row)),
    ];
  }

  for (const p of PIECES) {
    const s = size(p);
    const el = h('div', { class: `piece piece-${p.id}`, role: 'button', tabindex: '0', 'aria-label': `Snowman ${p.label}` });
    el.style.width = `${s.w}px`;
    el.style.height = `${s.h}px`;
    el.appendChild(gridCanvas(p.rows, PAL));
    box.appendChild(el);
    els.set(p.id, el);
    home(p);

    // Where the drag started: the pointer, and the piece's centre.
    let start: { x: number; y: number; cx: number; cy: number } | null = null;
    let moved = false;

    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      const pt = fit.toLocal(e);
      const at = spots.get(p.id);
      const [cx, cy] = at ? [at[0] * PX + s.w / 2, at[1] * PX + s.h / 2] : p.tray;
      start = { x: pt.x, y: pt.y, cx, cy };
      moved = false;
      el.classList.remove('settle');
      el.classList.add('dragging');
      el.style.clipPath = ''; // show all of it while it's carried
      el.style.zIndex = '60';
      sfx.click();
    });
    el.addEventListener('pointermove', (e) => {
      if (!start) return;
      const pt = fit.toLocal(e);
      const dx = pt.x - start.x;
      const dy = pt.y - start.y;
      if (Math.hypot(dx, dy) > 8) moved = true;
      if (!moved) return;
      // Follow the pointer, stepping from pixel to pixel so it's clear where it will land.
      const [col, row] = gridSpot(p, start.cx + dx - s.w / 2, start.cy + dy - s.h / 2);
      el.style.left = `${col * PX}px`;
      el.style.top = `${row * PX}px`;
      el.style.transform = 'scale(1)';
    });
    const finish = (e: PointerEvent) => {
      if (!start) return;
      const pt = fit.toLocal(e);
      const cx = start.cx + (pt.x - start.x);
      const cy = start.cy + (pt.y - start.y);
      start = null;
      el.classList.remove('dragging');
      if (!moved) {
        // A click: a piece in the tray hops onto the snowman (easy for small hands);
        // a piece already out stays where it is.
        if (!spots.has(p.id)) drop(p, [...p.at]);
        else home(p);
        return;
      }
      // Dropped on the tray, or outside the globe: it goes home to the tray.
      if (cx < trayRight || !inGlass(cx / PX, cy / PX)) {
        const was = spots.delete(p.id);
        persist();
        home(p);
        if (was) update(false);
        return;
      }
      drop(p, gridSpot(p, cx - s.w / 2, cy - s.h / 2));
    };
    el.addEventListener('pointerup', finish);
    el.addEventListener('pointercancel', finish);
    el.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && !spots.has(p.id)) {
        e.preventDefault();
        drop(p, [...p.at]);
      }
    });
  }

  function drop(p: Piece, at: Spot) {
    const isNew = !spots.has(p.id);
    spots.set(p.id, at);
    persist();
    home(p);
    sfx.pop();
    if (isNew) {
      update(true);
    }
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
    // It goes away by itself after a few seconds, or with a click.
    clearTimeout(hideTimer);
    hideTimer = window.setTimeout(hideBubble, 4500);
  }
  let hideTimer = 0;
  function hideBubble() {
    clearTimeout(hideTimer);
    bubble.classList.remove('show');
  }
  bubble.addEventListener('click', hideBubble);

  // No ending: keep decorating as long as you like. Once all three snowballs
  // are out he starts talking, and the day quietly counts as done.
  let talked = false;
  function update(justPlaced: boolean) {
    const built = CORE.every((id) => spots.has(id));
    again.hidden = !built;
    if (!built) hideBubble();
    else if (justPlaced && !talked) {
      talked = true; // he says hello once; after that, only when asked
      talk();
    }
    if (built) ctx.complete();
  }

  again.addEventListener('click', talk);
  shake.addEventListener('click', () => {
    sfx.jump();
    snow.flurry();
    box.classList.remove('shaking');
    void box.offsetWidth;
    box.classList.add('shaking');
  });
  reset.addEventListener('click', () => {
    spots.clear();
    talked = false;
    persist();
    PIECES.forEach(home);
    sfx.click();
    update(false);
  });

  update(false);
  cleanup = () => {
    snow.stop();
    lights.stop();
    clearTimeout(hideTimer);
    fit.destroy();
  };
}

/** The room, the tray, and the snowglobe (glass, snow floor and base), all in flat pixels. */
function layer(cls: string) {
  const c = document.createElement('canvas');
  c.width = ART_W;
  c.height = ART_H;
  c.className = `pixel day02-bg ${cls}`;
  c.style.width = `${ART_W * PX}px`;
  c.style.height = `${ART_H * PX}px`;
  return c;
}

/** The room and tray, then the snowglobe on its own layer so it can shake by itself. */
function backdrop(): HTMLCanvasElement[] {
  const c = layer('day02-room');
  let g = c.getContext('2d')!;
  const rand = rng(7);
  // The room: soft lavender-blue tiles, a little darker near the floor.
  mosaic(g, 0, 0, ART_W, ART_H, 2, ['#e4e7f4', '#dde2f1', '#e9ecf7', '#d7dcee'], rand);
  mosaic(g, 0, ART_H - 4, ART_W, 4, 2, ['#cdd4ea', '#c6cee6', '#d3d9ec'], rand);

  // The tray: a frosty panel with a dotted edge.
  g.fillStyle = '#cfe3f0';
  g.fillRect(TRAY.x, TRAY.y, TRAY.w, TRAY.h);
  g.fillStyle = '#a9c9de';
  for (let x = TRAY.x; x < TRAY.x + TRAY.w; x += 2) (g.fillRect(x, TRAY.y, 1, 1), g.fillRect(x, TRAY.y + TRAY.h - 1, 1, 1));
  for (let y = TRAY.y; y < TRAY.y + TRAY.h; y += 2) (g.fillRect(TRAY.x, y, 1, 1), g.fillRect(TRAY.x + TRAY.w - 1, y, 1, 1));

  const globe = layer('day02-globe');
  g = globe.getContext('2d')!;
  const { cx, cy, r, floor } = GLOBE;
  const inside = (x: number, y: number, rr = r) => (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= rr * rr;
  // Shadow under the globe, then the glass: icy tiles inside the circle.
  for (let y = 0; y < ART_H; y++)
    for (let x = 0; x < ART_W; x++) {
      if (!inside(x, y)) continue;
      const pal = y >= floor ? SNOW : GLASS;
      const tile = y >= floor ? 1 : 2;
      const tx = x - (x % tile);
      const ty = y - (y % tile);
      const pick = Math.floor(rng(tx * 131 + ty * 7 + 3)() * pal.length);
      g.fillStyle = pal[pick];
      g.fillRect(x, y, 1, 1);
    }
  // A soft mound of snow at the bottom, and the snowman's shadow on it.
  for (let x = 0; x < ART_W; x++) if (inside(x, floor - 1) && Math.abs(x + 0.5 - cx) < 8) (g.fillStyle = '#ffffff'), g.fillRect(x, floor - 1, 1, 1);
  g.fillStyle = '#e1ecf3';
  g.fillRect(52, floor, 7, 1);
  // The glass edge: a thin pale ring.
  for (let y = 0; y < ART_H; y++)
    for (let x = 0; x < ART_W; x++)
      if (inside(x, y) && !inside(x, y, r - 1)) {
        g.fillStyle = '#f7fcff';
        g.fillRect(x, y, 1, 1);
      }
  // The base: gold band, red stand with gold dots, darker foot.
  const baseX = Math.floor(cx - 14);
  g.fillStyle = '#edc76a';
  g.fillRect(baseX + 1, 35, 27, 1);
  g.fillStyle = '#c3402e';
  g.fillRect(baseX, 36, 29, 4);
  g.fillStyle = '#9e2f20';
  g.fillRect(baseX + 1, 40, 27, 1);
  g.fillStyle = '#b9c2dd';
  g.fillRect(baseX + 2, 41, 25, 1);
  return [c, globe];
}

/** Where the twinkly lights sit on the globe's base, in art pixels. */
function lightSpots(): [number, number][] {
  const baseX = Math.floor(GLOBE.cx - 14);
  const spots: [number, number][] = [];
  for (let x = baseX + 3; x < baseX + 26; x += 4) spots.push([x, 37], [x + 2, 38]);
  return spots;
}

/** Coloured lights along the base that twinkle on and off. */
function baseLights(still: boolean) {
  const c = document.createElement('canvas');
  c.width = ART_W;
  c.height = ART_H;
  c.className = 'pixel day02-bg day02-lights';
  c.style.width = `${ART_W * PX}px`;
  c.style.height = `${ART_H * PX}px`;
  const g = c.getContext('2d')!;
  // Bright and dim pairs: gold, white, green, blue, pink.
  const COLORS: [string, string][] = [
    ['#ffe066', '#a8822e'],
    ['#ffffff', '#b98a86'],
    ['#7ee07a', '#3f7a4f'],
    ['#7cc8ff', '#3d6a99'],
    ['#ff9ad5', '#a35583'],
  ];
  const lights = lightSpots().map(([x, y], i) => ({ x, y, color: COLORS[i % COLORS.length], on: i % 2 === 0 }));
  const draw = () => {
    g.clearRect(0, 0, ART_W, ART_H);
    for (const l of lights) {
      g.fillStyle = l.on ? l.color[0] : l.color[1];
      g.fillRect(l.x, l.y, 1, 1);
    }
  };
  draw();
  if (still) return { el: c, stop() {} };
  // Every so often a few lights blink, so the base sparkles.
  const timer = window.setInterval(() => {
    for (const l of lights) if (Math.random() < 0.35) l.on = !l.on;
    draw();
  }, 380);
  return { el: c, stop: () => clearInterval(timer) };
}

/** White shine on the glass, drawn above the snowman so it looks like it's inside. */
function glassShine(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = ART_W;
  c.height = ART_H;
  c.className = 'pixel day02-shine';
  c.style.width = `${ART_W * PX}px`;
  c.style.height = `${ART_H * PX}px`;
  const g = c.getContext('2d')!;
  const { cx, cy, r } = GLOBE;
  g.fillStyle = '#ffffff';
  // An arc of light on the upper left of the glass.
  for (let a = 200; a <= 250; a += 2) {
    const rad = (a * Math.PI) / 180;
    g.fillRect(Math.round(cx + Math.cos(rad) * (r - 2.5) - 0.5), Math.round(cy + Math.sin(rad) * (r - 2.5) - 0.5), 1, 1);
  }
  g.globalAlpha = 0.7;
  disc(g, cx - 9, cy - 11, 0.8, '#ffffff');
  return c;
}

/** Snow drifting inside the globe, in small pixels. flurry() stirs it up. */
function snowfall(still: boolean) {
  const el = document.createElement('canvas');
  el.width = W;
  el.height = H;
  el.className = 'day02-snow';
  const g = el.getContext('2d')!;
  const cx = GLOBE.cx * PX;
  const cy = GLOBE.cy * PX;
  const r = (GLOBE.r - 1.2) * PX;
  const floor = GLOBE.floor * PX;
  const rand = Math.random;
  const flakes = Array.from({ length: 46 }, () => ({ x: cx + (rand() * 2 - 1) * r, y: cy + (rand() * 2 - 1) * r, v: 0.25 + rand() * 0.45, d: rand() * 6 }));
  let boost = 0;
  let raf = 0;
  let last = performance.now();
  const drawAll = () => {
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#ffffff';
    for (const f of flakes) {
      if ((f.x - cx) ** 2 + (f.y - cy) ** 2 > r * r || f.y > floor - 8) continue;
      g.fillRect(Math.round(f.x / 8) * 8, Math.round(f.y / 8) * 8, 8, 8);
    }
  };
  const step = (now: number) => {
    const dt = Math.min(3, (now - last) / 16.7);
    last = now;
    boost *= Math.pow(0.97, dt);
    for (const f of flakes) {
      f.d += 0.03 * dt;
      f.y += (f.v + boost * 2.5) * dt;
      f.x += (Math.sin(f.d) * 0.4 + Math.cos(f.d * 1.7) * boost * 3) * dt;
      if (f.y > floor - 8 || (f.x - cx) ** 2 + (f.y - cy) ** 2 > r * r * 1.1) {
        // Back to the top of the glass.
        f.y = cy - r + 10 + rand() * 30;
        f.x = cx + (rand() * 2 - 1) * r * 0.7;
      }
    }
    drawAll();
    raf = requestAnimationFrame(step);
  };
  drawAll();
  if (!still) raf = requestAnimationFrame(step);
  return {
    el,
    flurry() {
      boost = 2.4;
      // Toss every flake back up for a swirl.
      for (const f of flakes) f.y -= rand() * r * 0.8;
    },
    stop: () => cancelAnimationFrame(raf),
  };
}

export function unmount() {
  cleanup?.();
  cleanup = null;
}
