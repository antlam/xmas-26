// Day 2: Build a Snowman, inside a snowglobe. Flat pixel art, no outlines.
import type { DayContext } from '../types';
import { fitBox, h, pick } from '../../lib/dom';
import { sfx } from '../../lib/sound';
import { load, save, KEYS } from '../../lib/storage';
import { SNOW, disc, gridCanvas, mosaic, rng } from '../../lib/flat';

// Inside the glass: icy blues a shade deeper than the room, so the white snowman stands out.
const GLASS = ['#b9daee', '#c3e0f1', '#aed3ea', '#cbe5f3', '#b4d7ec'];
import { GLOBE, PAL, PIECES, PX, TRAY, type Piece } from './pieces';
import './day02.css';
import { withIcon } from '../../lib/icons';

const W = 1200;
const H = 660;
const ART_W = Math.ceil(W / PX);
const ART_H = Math.ceil(H / PX);

const PRAISE = ['Great!', 'Perfect!', 'Brrr-illiant!', 'Snow good!', 'Yay!', 'Super!'];
const SNAP_DISTANCE = 150;

let cleanup: (() => void) | null = null;

const size = (p: Piece) => ({ w: p.rows[0].length * PX, h: p.rows.length * PX });
const slot = (p: Piece) => {
  const s = size(p);
  return [p.at[0] * PX + s.w / 2, p.at[1] * PX + s.h / 2] as const;
};

export function mount(container: HTMLElement, ctx: DayContext) {
  const fit = fitBox(container, W, H);
  const box = fit.box;
  box.classList.add('day02');
  const placed = new Set(load<string[]>(KEYS.snowman, []).filter((id) => PIECES.some((p) => p.id === id)));

  box.append(backdrop());
  const ghosts = h('div', { class: 'ghosts' });
  box.append(ghosts);
  const snow = snowfall(ctx.reducedMotion);
  box.append(snow.el, glassShine());
  const bubble = h('div', { class: 'speech', 'aria-live': 'polite' });
  const again = h('button', { class: 'btn primary', type: 'button' }, withIcon('smile', 'Say something else!'));
  const reset = h('button', { class: 'btn', type: 'button' }, withIcon('snowman', 'Build again'));
  const shake = h('button', { class: 'btn', type: 'button' }, withIcon('snowflake', 'Shake the globe'));
  const actions = h('div', { class: 'day02-actions' }, [again, shake, reset]);
  box.append(bubble, actions);

  const els = new Map<string, HTMLElement>();
  const trayScale = (p: Piece) => {
    const s = size(p);
    return p.id.startsWith('button') ? 2 : Math.min(1, 170 / s.w, 140 / s.h);
  };

  function place(el: HTMLElement, p: Piece, x: number, y: number, scale: number) {
    const s = size(p);
    el.style.left = `${x - s.w / 2}px`;
    el.style.top = `${y - s.h / 2}px`;
    el.style.transform = `scale(${scale})`;
  }

  function home(p: Piece) {
    const el = els.get(p.id)!;
    el.classList.add('settle');
    if (placed.has(p.id)) {
      const [x, y] = slot(p);
      place(el, p, x, y, 1);
      el.style.zIndex = String(10 + p.z);
      el.classList.add('placed');
    } else {
      place(el, p, p.tray[0], p.tray[1], trayScale(p));
      el.style.zIndex = '30';
      el.classList.remove('placed');
    }
  }

  for (const p of PIECES) {
    const s = size(p);
    // A faint silhouette showing where each piece goes.
    const ghost = gridCanvas(p.rows, Object.fromEntries(Object.keys(PAL).map((k) => [k, '#ffffff'])), 'ghost');
    Object.assign(ghost.style, { left: `${p.at[0] * PX}px`, top: `${p.at[1] * PX}px`, width: `${s.w}px`, height: `${s.h}px` });
    ghosts.appendChild(ghost);

    const el = h('div', { class: `piece piece-${p.id}`, role: 'button', tabindex: '0', 'aria-label': `Snowman ${p.label}` });
    el.style.width = `${s.w}px`;
    el.style.height = `${s.h}px`;
    el.appendChild(gridCanvas(p.rows, PAL));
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
      place(el, p, start.px + dx, start.py + dy, moved ? 1 : trayScale(p));
    });
    const finish = (e: PointerEvent) => {
      if (!start) return;
      const pt = fit.toLocal(e);
      const x = start.px + (pt.x - start.x);
      const y = start.py + (pt.y - start.y);
      start = null;
      el.classList.remove('dragging');
      const [sx, sy] = slot(p);
      // A click (no drag) sends the piece straight to its spot: easy for small hands.
      if (!moved || Math.hypot(x - sx, y - sy) < SNAP_DISTANCE) snap(p);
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
    const [x, y] = slot(p);
    const el = h('div', { class: 'praise', text: pick(PRAISE) });
    el.style.left = `${x}px`;
    el.style.top = `${y - size(p).h / 2 - 30}px`;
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
  }

  function update(justPlaced: boolean) {
    const done = placed.size === PIECES.length;
    box.classList.toggle('done', done);
    actions.hidden = !done;
    if (!done) bubble.classList.remove('show');
    if (done && justPlaced) {
      setTimeout(() => {
        sfx.win();
        snow.flurry();
        talk();
        ctx.complete();
      }, 450);
    } else if (done) {
      talk();
      ctx.complete();
    }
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
    placed.clear();
    save(KEYS.snowman, []);
    PIECES.forEach(home);
    sfx.click();
    update(false);
  });

  update(false);
  cleanup = () => {
    snow.stop();
    fit.destroy();
  };
}

/** The room, the tray, and the snowglobe (glass, snow floor and base), all in flat pixels. */
function backdrop(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = ART_W;
  c.height = ART_H;
  c.className = 'pixel day02-bg';
  c.style.width = `${ART_W * PX}px`;
  c.style.height = `${ART_H * PX}px`;
  const g = c.getContext('2d')!;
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
  const baseX = Math.floor(cx - 12);
  g.fillStyle = '#edc76a';
  g.fillRect(baseX + 1, 34, 23, 1);
  g.fillStyle = '#c3402e';
  g.fillRect(baseX, 35, 25, 4);
  g.fillStyle = '#edc76a';
  for (let x = baseX + 2; x < baseX + 24; x += 4) g.fillRect(x, 36, 1, 1), g.fillRect(x + 2, 37, 1, 1);
  g.fillStyle = '#9e2f20';
  g.fillRect(baseX + 1, 39, 23, 1);
  g.fillStyle = '#b9c2dd';
  g.fillRect(baseX + 2, 40, 21, 1);
  return c;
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
