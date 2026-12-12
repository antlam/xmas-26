// Day 2: Snowball Toss. The family's elves from Day 1 (and the pet) pop up from
// behind snow walls; click to throw a snowball at them. Flat pixel art.
//
// Two depths: a far row of three walls, drawn with smaller pixels, and a near row of two walls in front of the gaps. Each row is its own
// canvas, so the pixels stay crisp at both sizes.
import type { DayContext } from '../types';
import { fitBox, h, pick } from '../../lib/dom';
import { sfx } from '../../lib/sound';
import { load, save } from '../../lib/storage';
import { ICE, SNOW, mosaic, rng } from '../../lib/flat';
import { withIcon } from '../../lib/icons';
import { SPRITE_H, SPRITE_W } from '../day06/elf';
import { PET, KID, familySprite, loadNames, loadOutfits } from '../day06/family';
import './snowball.css';

const W = 1200;
const H = 660;
const WALL_W = 20; // art pixels, at either depth
const PEEK = 18; // rows of a sprite that show above the wall when fully up
const ROUND = 30; // seconds
const STREAK = 3; // hits in a row for each step up in the multiplier
const MAX_MULT = 4;
const BEST_KEY = 'day02.snowball.best';
const INK = '#2b1d1d';
// Roughly where each one's face is on their sprite (row), for the snow splat.
const FACE = [10, 10, 13, 14];
const CHEERS = ['SPLAT!', 'BULLSEYE!', 'GOTCHA!', 'BOOF!'];

/** One depth of the scene: its pixel size and where its walls stand. */
interface Layer {
  px: number; // design pixels per art pixel
  w: number;
  h: number;
  wallTop: number; // top row of this row's walls
  wallBottom: number;
  walls: number[]; // left column of each wall
}
const FAR: Layer = { px: 8, w: 150, h: 83, wallTop: 43, wallBottom: 50, walls: [8, 65, 122] };
const NEAR: Layer = { px: 12, w: 100, h: 55, wallTop: 38, wallBottom: 46, walls: [18, 62] };
const HORIZON = 33; // far layer row where the snow starts

/** Every hiding spot, near ones first (they're in front for hit tests). */
const LANES = [...NEAR.walls.map((x) => ({ layer: NEAR, x })), ...FAR.walls.map((x) => ({ layer: FAR, x }))];

type SlotState = 'down' | 'rising' | 'up' | 'hit' | 'ducking';
interface Slot {
  who: number;
  state: SlotState;
  rise: number; // rows showing above the wall, 0..PEEK
  timer: number;
  splat: boolean; // got hit: snow on the face until they're back down
}
interface Ball {
  fx: number;
  fy: number;
  tx: number;
  ty: number;
  t: number;
}
interface Flake {
  x: number;
  y: number;
  vy: number; // art pixels a second
  phase: number;
}
interface Puff {
  x: number;
  y: number;
  t: number;
}

let cleanup: (() => void) | null = null;

export function mount(container: HTMLElement, ctx: DayContext) {
  const fit = fitBox(container, W, H);
  const box = fit.box;
  box.classList.add('snowball');

  const names = loadNames([...ctx.content.family.names, ctx.content.family.pet]);
  const outfits = loadOutfits();
  // Each family member as a small canvas, drawn once.
  const sprites = outfits.map((o, i) => {
    const c = document.createElement('canvas');
    c.width = SPRITE_W;
    c.height = SPRITE_H;
    familySprite(i, o).draw(c.getContext('2d')!);
    return c;
  });

  const layerCanvas = (l: Layer, cls: string) => {
    const c = document.createElement('canvas');
    c.width = l.w;
    c.height = l.h;
    c.className = `pixel snowball-art ${cls}`;
    return c;
  };
  const far = layerCanvas(FAR, 'far');
  const near = layerCanvas(NEAR, 'near');
  const gFar = far.getContext('2d')!;
  const gNear = near.getContext('2d')!;
  const bg = paintBackground();
  const farWalls = paintWalls(FAR);
  const nearFront = paintNearFront();

  const hud = h('div', { class: 'snowball-hud' });
  const hits = h('span', { text: 'SCORE 0' });
  const multEl = h('span', { class: 'snowball-mult', text: 'x1' });
  const clock = h('span', { text: `TIME ${ROUND}` });
  hud.append(hits, multEl, clock);
  const popLayer = h('div', { class: 'snowball-pops' });
  const card = h('div', { class: 'snowball-card' });
  box.append(far, near, popLayer, hud, card);

  let slots: Slot[] = [];
  let balls: Ball[] = [];
  let puffs: Puff[] = [];
  let score = 0;
  let streak = 0; // hits in a row; a miss starts it again
  let elapsed = 0;
  let spawn = 0;
  let playing = false;
  let best = load<number>(BEST_KEY, 0);
  let raf = 0;
  let last = performance.now();
  // Snowfall at both depths: small flakes far away, bigger ones up close.
  const flakes = (l: Layer, n: number, speed: number): Flake[] =>
    Array.from({ length: n }, () => ({ x: Math.random() * l.w, y: Math.random() * l.h, vy: speed * (0.7 + Math.random() * 0.6), phase: Math.random() * 6.3 }));
  const farFlakes = flakes(FAR, 45, 7);
  const nearFlakes = flakes(NEAR, 22, 6);

  function reset() {
    slots = LANES.map(() => ({ who: -1, state: 'down', rise: 0, timer: 0, splat: false }));
    balls = [];
    puffs = [];
    score = 0;
    streak = 0;
    elapsed = 0;
    spawn = 0.5;
    hits.textContent = 'SCORE 0';
    showMult();
    clock.textContent = `TIME ${ROUND}`;
  }

  function showCard(title: string, lines: string[], button: string) {
    const go = h('button', { class: 'btn primary big', type: 'button' }, withIcon('play', button));
    go.addEventListener('click', start);
    card.replaceChildren(h('h2', { text: title }), ...lines.map((l) => h('p', { text: l })), go);
    card.hidden = false;
    go.focus({ preventScroll: true });
  }

  function start() {
    reset();
    card.hidden = true;
    playing = true;
    sfx.start();
  }

  function finish() {
    playing = false;
    for (const s of slots) if (s.state !== 'down') s.state = 'ducking';
    const newBest = score > best;
    if (newBest) {
      best = score;
      save(BEST_KEY, best);
    }
    sfx.win();
    ctx.complete();
    showCard("Time's up!", [`You scored ${score}!`, newBest && score > 0 ? 'New best score!' : best ? `Best: ${best}` : ''], 'Play again');
  }

  /** x1 for the first hits, then one more for every STREAK hits in a row. */
  const mult = () => Math.min(MAX_MULT, 1 + Math.floor(streak / STREAK));
  function showMult(bump = false) {
    const m = mult();
    multEl.textContent = `x${m}`;
    multEl.classList.toggle('hot', m > 1);
    if (bump) {
      multEl.classList.remove('bump');
      void multEl.offsetWidth; // restart the little pop
      multEl.classList.add('bump');
    }
  }

  /** A floating message, at a spot in design pixels. */
  function popup(x: number, y: number, text: string, big = false) {
    const el = h('div', { class: `snowball-pop${big ? ' big' : ''}`, text });
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    popLayer.append(el);
    setTimeout(() => el.remove(), 900);
  }

  /** Who's showing right now (so the same one doesn't pop up twice at once). */
  const showing = () => new Set(slots.filter((s) => s.state !== 'down').map((s) => s.who));

  function update(dt: number) {
    if (playing) {
      elapsed += dt;
      const d = Math.min(1, elapsed / ROUND);
      clock.textContent = `TIME ${Math.max(0, Math.ceil(ROUND - elapsed))}`;
      spawn -= dt;
      if (spawn <= 0) {
        const free = slots.filter((s) => s.state === 'down');
        const out = showing();
        const who = [0, 1, 2, 3].filter((i) => !out.has(i));
        if (free.length && who.length) {
          const s = pick(free);
          s.who = pick(who);
          s.state = 'rising';
          s.timer = 1.4 - 0.55 * d; // how long they stay up
        }
        spawn = 0.85 - 0.4 * d + Math.random() * 0.3;
      }
      if (elapsed >= ROUND) finish();
    }
    for (const s of slots) {
      if (s.state === 'rising') {
        s.rise = Math.min(PEEK, s.rise + 110 * dt);
        if (s.rise >= PEEK) s.state = 'up';
      } else if (s.state === 'up' || s.state === 'hit') {
        s.timer -= dt;
        if (s.timer <= 0) s.state = 'ducking';
      } else if (s.state === 'ducking') {
        s.rise = Math.max(0, s.rise - 90 * dt);
        if (s.rise <= 0) {
          s.state = 'down';
          s.who = -1;
          s.splat = false;
        }
      }
    }
    for (const b of balls) {
      b.t += dt / 0.24;
      if (b.t >= 1) land(b);
    }
    balls = balls.filter((b) => b.t < 1);
    if (!ctx.reducedMotion) {
      fall(farFlakes, FAR, dt);
      fall(nearFlakes, NEAR, dt);
    }
    for (const p of puffs) p.t += dt / 0.35;
    puffs = puffs.filter((p) => p.t < 1);
  }

  /** A snowball arrives (near-layer art pixels): did it hit someone peeking over a wall? */
  function land(b: Ball) {
    const dx = b.tx * NEAR.px;
    const dy = b.ty * NEAR.px;
    const over = (s: Slot, k: number) => {
      if (s.who < 0 || s.state === 'down' || s.rise < 5) return false;
      const { layer: l, x } = LANES[k];
      return dx >= (x + 2) * l.px && dx < (x + WALL_W - 2) * l.px && dy >= (l.wallTop - s.rise) * l.px && dy < l.wallTop * l.px;
    };
    // Anyone showing counts, even on their way back down, but only once.
    const i = slots.findIndex((s, k) => !s.splat && over(s, k));
    puffs.push({ x: b.tx, y: b.ty, t: 0 });
    // Another snowball at someone already splatted: no points, but not a miss either.
    if (i < 0 && slots.some((s, k) => s.splat && over(s, k))) return;
    if (i < 0) {
      sfx.bump();
      // A miss starts the streak again.
      if (mult() > 1) popup(b.tx * NEAR.px, b.ty * NEAR.px - 40, 'STREAK OVER');
      streak = 0;
      showMult();
      return;
    }
    const s = slots[i];
    const { layer: l, x } = LANES[i];
    const pet = s.who === PET;
    if (s.state !== 'ducking') {
      s.state = 'hit';
      s.timer = 0.5;
    }
    s.splat = true;
    const m = mult();
    const points = (pet ? 3 : 1) * m;
    score += points;
    streak++;
    hits.textContent = `SCORE ${score}`;
    showMult(mult() > m);
    if (pet) sfx.bonus();
    else sfx.coin();
    popup((x + WALL_W / 2) * l.px, (l.wallTop - PEEK - 3) * l.px, `${pick(CHEERS)} ${names[s.who]} +${points}${m > 1 ? ` (x${m})` : ''}`, pet || m > 1);
  }

  /** Everyone peeking over this layer's walls. */
  function drawPeekers(g: CanvasRenderingContext2D, layer: Layer) {
    slots.forEach((s, k) => {
      const lane = LANES[k];
      if (lane.layer !== layer || s.who < 0 || s.rise <= 0) return;
      // Stand them behind the wall, poking up by `rise` rows.
      const x = lane.x + (WALL_W - SPRITE_W) / 2;
      const y = Math.round(layer.wallTop - s.rise) - (s.who === KID ? 3 : s.who === PET ? 5 : 0);
      g.save();
      g.beginPath();
      g.rect(0, 0, layer.w, layer.wallTop + 1);
      g.clip();
      g.drawImage(sprites[s.who], x, y);
      if (s.splat) splat(g, x + 8, y + FACE[s.who]);
      g.restore();
    });
  }

  function render(t: number) {
    // Far row: sky, far snow, then the far elves and their walls, softened by a little haze.
    gFar.drawImage(bg, 0, 0);
    drawPeekers(gFar, FAR);
    gFar.drawImage(farWalls, 0, 0);
    drawSnow(gFar, farFlakes);

    // Near row, on top: its elves, walls, the near snow, and the snowballs in flight.
    gNear.clearRect(0, 0, NEAR.w, NEAR.h);
    drawPeekers(gNear, NEAR);
    gNear.drawImage(nearFront, 0, 0);
    drawSnow(gNear, nearFlakes);
    for (const b of balls) {
      const x = b.fx + (b.tx - b.fx) * b.t;
      const y = b.fy + (b.ty - b.fy) * b.t - Math.sin(Math.PI * b.t) * 8;
      const r = b.t < 0.5 ? 2 : 1;
      gNear.fillStyle = INK;
      gNear.fillRect(Math.round(x) - r - 1, Math.round(y) - r, r * 2 + 2, r * 2);
      gNear.fillRect(Math.round(x) - r, Math.round(y) - r - 1, r * 2, r * 2 + 2);
      gNear.fillStyle = '#ffffff';
      gNear.fillRect(Math.round(x) - r, Math.round(y) - r, r * 2, r * 2);
    }
    for (const p of puffs) {
      const n = Math.round(1 + p.t * 3);
      gNear.fillStyle = `rgba(255,255,255,${1 - p.t})`;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [1, -1], [-1, 1]]) gNear.fillRect(Math.round(p.x + dx * n), Math.round(p.y + dy * n), 1, 1);
    }
    // The snowball pile twinkles a little to show where they come from.
    if (Math.floor(t * 2) % 2 === 0) {
      gNear.fillStyle = '#c9dce8';
      gNear.fillRect(48, 46, 1, 1);
    }
  }

  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render(now / 1000);
    raf = requestAnimationFrame(frame);
  }

  near.addEventListener('pointerdown', (e) => {
    if (!playing) return;
    const p = fit.toLocal(e);
    balls.push({ fx: NEAR.w / 2, fy: NEAR.h - 5, tx: p.x / NEAR.px, ty: p.y / NEAR.px, t: 0 });
    sfx.jump();
  });

  reset();
  showCard(
    'Snowball fight!',
    [`${names.slice(0, 3).join(', ')} and ${names[PET]} are hiding behind the snow walls.`, 'Click to throw a snowball when someone pops up!', `Hitting ${names[PET]} is worth 3!`, `Hit ${STREAK} in a row for x2, then x3, x4. A miss starts it again!`],
    'Start',
  );
  raf = requestAnimationFrame(frame);

  cleanup = () => {
    cancelAnimationFrame(raf);
    fit.destroy();
  };
}

function fall(list: Flake[], l: Layer, dt: number) {
  for (const f of list) {
    f.y += f.vy * dt;
    f.phase += dt * 1.5;
    if (f.y > l.h) {
      f.y = -1;
      f.x = Math.random() * l.w;
    }
  }
}

/** White flakes with a pale blue pixel underneath, so they show on the snow too. */
function drawSnow(g: CanvasRenderingContext2D, list: Flake[]) {
  for (const f of list) {
    const x = Math.round(f.x + Math.sin(f.phase) * 1.5);
    const y = Math.round(f.y);
    g.fillStyle = '#c3d9e8';
    g.fillRect(x, y + 1, 1, 1);
    g.fillStyle = '#ffffff';
    g.fillRect(x, y, 1, 1);
  }
}

/** A splat of snow on a face. */
function splat(g: CanvasRenderingContext2D, cx: number, cy: number) {
  g.fillStyle = '#ffffff';
  g.fillRect(cx - 3, cy - 1, 6, 3);
  g.fillRect(cx - 2, cy - 2, 4, 5);
  g.fillRect(cx - 4, cy, 1, 1);
  g.fillRect(cx + 3, cy - 2, 1, 1);
  g.fillRect(cx + 1, cy + 3, 1, 1);
  g.fillStyle = '#dfeaf2';
  g.fillRect(cx - 2, cy + 2, 4, 1);
}

/** Sky, far pines and the snowfield, in the far layer's pixels. */
function paintBackground(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = FAR.w;
  c.height = FAR.h;
  const g = c.getContext('2d')!;
  const rand = rng(2);
  mosaic(g, 0, 0, FAR.w, HORIZON, 2, ICE, rand);
  mosaic(g, 0, HORIZON, FAR.w, FAR.h - HORIZON, 1, SNOW, rand);
  // A soft line where the far snow meets the sky.
  g.fillStyle = '#e6f0f6';
  g.fillRect(0, HORIZON, FAR.w, 1);
  // Small pines along the horizon, and two bigger ones a little nearer.
  for (const [x, hgt, base] of [[5, 10, HORIZON], [20, 7, HORIZON], [48, 9, HORIZON], [100, 8, HORIZON], [139, 11, HORIZON], [33, 14, HORIZON + 5], [112, 13, HORIZON + 4]]) {
    g.fillStyle = '#3f7a4f';
    for (let r = 0; r < hgt; r++) g.fillRect(x - Math.floor(r / 2), base - hgt + r, Math.floor(r / 2) * 2 + 1, 1);
    g.fillStyle = '#6b4226';
    g.fillRect(x, base, 1, 1);
  }
  return c;
}

/** Outlined snow walls for one row, on a transparent layer. */
function paintWalls(l: Layer): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = l.w;
  c.height = l.h;
  const g = c.getContext('2d')!;
  for (const x0 of l.walls) {
    const top = l.wallTop;
    const bottom = l.wallBottom;
    // Outlined like the elves, so the walls stand out from the snow.
    g.fillStyle = INK;
    g.fillRect(x0 + 1, top, WALL_W - 2, 1);
    g.fillRect(x0, top + 1, WALL_W, bottom - top + 1);
    g.fillStyle = '#f4f9fc';
    g.fillRect(x0 + 1, top + 1, WALL_W - 2, bottom - top - 1);
    // Snow blocks, and a shaded bottom.
    g.fillStyle = '#b9d2e2';
    for (let y = top + 3; y < bottom - 1; y += 3) g.fillRect(x0 + 1, y, WALL_W - 2, 1);
    for (let y = top + 1, row = 0; y < bottom - 1; y += 3, row++)
      for (let x = x0 + (row % 2 ? 4 : 7); x < x0 + WALL_W - 2; x += 7) g.fillRect(x, y, 1, 2);
    g.fillStyle = '#d6e6f0';
    g.fillRect(x0 + 1, bottom - 1, WALL_W - 2, 1);
    g.fillStyle = '#ffffff';
    g.fillRect(x0 + 2, top + 1, WALL_W - 4, 1);
    // A soft shadow on the snow in front.
    g.fillStyle = '#dbe8f1';
    g.fillRect(x0 + 1, bottom + 2, WALL_W - 2, 1);
  }
  return c;
}

/** The near walls, the near snow and the snowball pile, drawn over everyone. */
function paintNearFront(): HTMLCanvasElement {
  const c = paintWalls(NEAR);
  const g = c.getContext('2d')!;
  mosaic(g, 0, NEAR.wallBottom + 2, NEAR.w, NEAR.h - NEAR.wallBottom - 2, 1, SNOW, rng(9));
  // A pile of outlined snowballs at the bottom, where the thrower stands.
  for (const [x, y] of [[48, 46], [46, 49], [50, 49], [44, 52], [48, 52], [52, 52]]) {
    g.fillStyle = INK;
    g.fillRect(x, y - 1, 3, 5);
    g.fillRect(x - 1, y, 5, 3);
    g.fillStyle = '#ffffff';
    g.fillRect(x, y, 3, 3);
    g.fillStyle = '#c9dce8';
    g.fillRect(x + 1, y + 2, 2, 1);
    g.fillRect(x + 2, y + 1, 1, 1);
  }
  return c;
}

export function unmount() {
  cleanup?.();
  cleanup = null;
}
