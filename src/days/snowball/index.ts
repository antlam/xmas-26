// Day 2: Snowball Toss. The family's elves from Day 1 (and the pet) pop up from
// behind snow walls; click to throw a snowball at them. Flat pixel art.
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
const PX = 12; // one art pixel = 12 design pixels
const ART_W = W / PX; // 100
const ART_H = H / PX; // 55
const HORIZON = 28; // where the far snow starts
const WALL_TOP = 36; // top row of the snow walls
const FRONT = 44; // the near snow starts here and hides everyone's legs
const WALLS = [4, 28, 52, 76]; // left column of each wall (each 20 wide)
const WALL_W = 20;
const PEEK = 18; // rows of a sprite that show above the wall when fully up
const ROUND = 45; // seconds
const BEST_KEY = 'day02.snowball.best';
// Roughly where each one's face is on their sprite (row), for the snow splat.
const FACE = [10, 10, 13, 14];
const CHEERS = ['SPLAT!', 'BULLSEYE!', 'GOTCHA!', 'BOOF!'];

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

  const art = document.createElement('canvas');
  art.width = ART_W;
  art.height = ART_H;
  art.className = 'pixel snowball-art';
  const g = art.getContext('2d')!;
  const bg = paintBackground();
  const front = paintFront();

  const hud = h('div', { class: 'snowball-hud' });
  const hits = h('span', { text: 'HITS 0' });
  const clock = h('span', { text: `TIME ${ROUND}` });
  hud.append(hits, clock);
  const popLayer = h('div', { class: 'snowball-pops' });
  const card = h('div', { class: 'snowball-card' });
  box.append(art, popLayer, hud, card);

  let slots: Slot[] = [];
  let balls: Ball[] = [];
  let puffs: Puff[] = [];
  let score = 0;
  let elapsed = 0;
  let spawn = 0;
  let playing = false;
  let best = load<number>(BEST_KEY, 0);
  let raf = 0;
  let last = performance.now();

  function reset() {
    slots = WALLS.map(() => ({ who: -1, state: 'down', rise: 0, timer: 0, splat: false }));
    balls = [];
    puffs = [];
    score = 0;
    elapsed = 0;
    spawn = 0.5;
    hits.textContent = 'HITS 0';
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

  function popup(x: number, y: number, text: string, big = false) {
    const el = h('div', { class: `snowball-pop${big ? ' big' : ''}`, text });
    el.style.left = `${x * PX}px`;
    el.style.top = `${y * PX}px`;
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
    for (const p of puffs) p.t += dt / 0.35;
    puffs = puffs.filter((p) => p.t < 1);
  }

  /** A snowball arrives: did it hit someone peeking over a wall? */
  function land(b: Ball) {
    const i = slots.findIndex((s, k) => {
      if (s.who < 0 || (s.state !== 'up' && s.state !== 'rising') || s.rise < 5) return false;
      const top = WALL_TOP - s.rise;
      return b.tx >= WALLS[k] + 2 && b.tx < WALLS[k] + WALL_W - 2 && b.ty >= top && b.ty < WALL_TOP;
    });
    puffs.push({ x: b.tx, y: b.ty, t: 0 });
    if (i < 0) {
      sfx.bump();
      return;
    }
    const s = slots[i];
    const pet = s.who === PET;
    s.state = 'hit';
    s.splat = true;
    s.timer = 0.5;
    score += pet ? 3 : 1;
    hits.textContent = `HITS ${score}`;
    if (pet) sfx.bonus();
    else sfx.coin();
    popup(WALLS[i] + WALL_W / 2, WALL_TOP - PEEK - 3, `${pick(CHEERS)} ${names[s.who]} +${pet ? 3 : 1}`, pet);
  }

  function render(t: number) {
    g.drawImage(bg, 0, 0);
    slots.forEach((s, k) => {
      if (s.who < 0 || s.rise <= 0) return;
      // Stand them behind the wall, poking up by `rise` rows.
      const x = WALLS[k] + (WALL_W - SPRITE_W) / 2;
      const y = Math.round(WALL_TOP - s.rise) - (s.who === KID ? 3 : s.who === PET ? 5 : 0);
      g.save();
      g.beginPath();
      g.rect(0, 0, ART_W, WALL_TOP + 1);
      g.clip();
      g.drawImage(sprites[s.who], x, y);
      if (s.splat) splat(g, x + 8, y + FACE[s.who]);
      g.restore();
    });
    g.drawImage(front, 0, 0);
    for (const b of balls) {
      const x = b.fx + (b.tx - b.fx) * b.t;
      const y = b.fy + (b.ty - b.fy) * b.t - Math.sin(Math.PI * b.t) * 8;
      const r = b.t < 0.5 ? 2 : 1;
      g.fillStyle = '#2b1d1d';
      g.fillRect(Math.round(x) - r - 1, Math.round(y) - r, r * 2 + 2, r * 2);
      g.fillRect(Math.round(x) - r, Math.round(y) - r - 1, r * 2, r * 2 + 2);
      g.fillStyle = '#ffffff';
      g.fillRect(Math.round(x) - r, Math.round(y) - r, r * 2, r * 2);
    }
    for (const p of puffs) {
      const n = Math.round(1 + p.t * 3);
      g.fillStyle = `rgba(255,255,255,${1 - p.t})`;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [1, -1], [-1, 1]]) g.fillRect(Math.round(p.x + dx * n), Math.round(p.y + dy * n), 1, 1);
    }
    // The snowball pile twinkles a little to show where they come from.
    if (Math.floor(t * 2) % 2 === 0) {
      g.fillStyle = '#c9dce8';
      g.fillRect(48, 46, 1, 1);
    }
  }

  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render(now / 1000);
    raf = requestAnimationFrame(frame);
  }

  art.addEventListener('pointerdown', (e) => {
    if (!playing) return;
    const p = fit.toLocal(e);
    balls.push({ fx: ART_W / 2, fy: ART_H - 5, tx: p.x / PX, ty: p.y / PX, t: 0 });
    sfx.jump();
  });

  reset();
  showCard(
    'Snowball Toss',
    [`${names.slice(0, 3).join(', ')} and ${names[PET]} are hiding behind the snow walls.`, 'Click to throw a snowball when someone pops up!', `Hitting ${names[PET]} is worth 3!`],
    'Start',
  );
  raf = requestAnimationFrame(frame);

  cleanup = () => {
    cancelAnimationFrame(raf);
    fit.destroy();
  };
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

function paintBackground(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = ART_W;
  c.height = ART_H;
  const g = c.getContext('2d')!;
  const rand = rng(2);
  mosaic(g, 0, 0, ART_W, HORIZON, 2, ICE, rand);
  // A row of little pines along the far snow.
  for (const [x, hgt] of [[3, 9], [14, 7], [40, 8], [63, 7], [88, 9], [97, 6]]) {
    g.fillStyle = '#3f7a4f';
    for (let r = 0; r < hgt; r++) g.fillRect(x - Math.floor(r / 2), HORIZON - hgt + r, Math.floor(r / 2) * 2 + 1, 1);
    g.fillStyle = '#6b4226';
    g.fillRect(x, HORIZON, 1, 1);
  }
  mosaic(g, 0, HORIZON, ART_W, ART_H - HORIZON, 1, SNOW, rand);
  return c;
}

/** The snow walls and the near snow, drawn over everyone. */
function paintFront(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = ART_W;
  c.height = ART_H;
  const g = c.getContext('2d')!;
  const rand = rng(9);
  const INK = '#2b1d1d';
  for (const x0 of WALLS) {
    // Outlined like the elves, so the walls stand out from the snow.
    g.fillStyle = INK;
    g.fillRect(x0 + 1, WALL_TOP, WALL_W - 2, 1);
    g.fillRect(x0, WALL_TOP + 1, WALL_W, FRONT - WALL_TOP + 1);
    g.fillStyle = '#f4f9fc';
    g.fillRect(x0 + 1, WALL_TOP + 1, WALL_W - 2, FRONT - WALL_TOP - 1);
    // Snow blocks, and a shaded bottom.
    g.fillStyle = '#b9d2e2';
    for (let y = WALL_TOP + 3; y < FRONT - 1; y += 3) g.fillRect(x0 + 1, y, WALL_W - 2, 1);
    for (let y = WALL_TOP + 1, row = 0; y < FRONT - 1; y += 3, row++)
      for (let x = x0 + (row % 2 ? 4 : 7); x < x0 + WALL_W - 2; x += 7) g.fillRect(x, y, 1, 2);
    g.fillStyle = '#d6e6f0';
    g.fillRect(x0 + 1, FRONT - 1, WALL_W - 2, 1);
    g.fillStyle = '#ffffff';
    g.fillRect(x0 + 2, WALL_TOP + 1, WALL_W - 4, 1);
  }
  mosaic(g, 0, FRONT, ART_W, ART_H - FRONT, 1, SNOW, rand);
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
