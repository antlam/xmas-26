import type { DayContext } from '../types';
import { RetroGame, type Phase } from '../../engine/retro';
import { hits, type Box } from '../../engine/collide';
import { loadSprite, pixelArt, flipped } from '../../engine/sprites';
import { pick, rand } from '../../lib/dom';
import { sfx } from '../../lib/sound';
import { load, save, KEYS } from '../../lib/storage';
import { snowmanSprite, type SnowmanSprite } from '../day02/saved';
import './day03.css';

const W = 320;
const H = 240;
const GROUND = 222;
const ROUND = 60; // seconds
// Where the nose is on the reindeer sprite (fractions of its width/height, facing right).
// Adjust if the drawn reindeer's nose sits elsewhere.
const NOSE = { x: 0.8, y: 0.3 };

const deerArt = pixelArt(
  [
    '......a...a.....',
    '.......a.a......',
    '........bbb.....',
    '........beb.n...',
    '........bbbbn...',
    '..bbbbbbbbb.....',
    '.bbbbbbbbbb.....',
    '.bbcccbbbbb.....',
    '..bbbbbbbb......',
    '..b.b...b.b.....',
    '..b.b...b.b.....',
    '..d.d...d.d.....',
  ],
  { a: '#edc76a', b: '#a8693c', c: '#d6a874', e: '#2b2218', n: '#e2513b', d: '#4a2e1a' },
);
const carrotArt = (o: string, l: string) =>
  pixelArt(['.l.l', '..l.', '.oo.', '.oo.', '.oo.', '..o.', '..o.'], { o, l });
const coalArt = pixelArt(['.kk..', 'kkkk.', 'kkjkk', '.kkkk', '..kk.'], { k: '#2b2218', j: '#5a4a3a' });

type Kind = 'carrot' | 'golden' | 'coal';
interface Item extends Box {
  kind: Kind;
  vy: number;
  sway: number;
}
interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

type Who = 'reindeer' | 'snowman';

/** Who's catching: the reindeer, or the snowman built on Day 2. */
interface Catcher {
  right: HTMLCanvasElement;
  left: HTMLCanvasElement;
  /** Where falling things get caught, for a catcher drawn at (x, y). */
  mouth(x: number, y: number, face: number): Box;
  /** Where the nose glows, or null for no glow. */
  nose(x: number, y: number, face: number): { x: number; y: number } | null;
  /** The silly face after eating coal. */
  funny(g: CanvasRenderingContext2D, x: number, y: number, face: number): void;
}

function reindeer(right: HTMLCanvasElement): Catcher {
  const w = right.width;
  const h = right.height;
  return {
    right,
    left: flipped(right),
    mouth: (x, y) => ({ x: x + 3, y: y - 2, w: w - 6, h: 14 }),
    nose: (x, y, face) => ({ x: face > 0 ? x + w * NOSE.x : x + w * (1 - NOSE.x), y: y + h * NOSE.y }),
    funny: drawFunnyFace,
  };
}

function snowman(s: SnowmanSprite): Catcher {
  const w = s.canvas.width;
  // Mirror an x position on the sprite when he faces left.
  const mx = (x: number, face: number, width = 1) => (face > 0 ? x : w - x - width);
  const { head, nose } = s;
  return {
    right: s.canvas,
    left: flipped(s.canvas),
    // He catches with his head: a bit wider than it, from the top of his hat down.
    mouth: (x, y, face) => ({ x: x + mx(head.x, face, head.w) - 5, y: y - 2, w: head.w + 10, h: head.y + head.h + 2 }),
    nose: (x, y, face) => (nose ? { x: x + mx(nose.x, face) + 0.5, y: y + nose.y + 0.5 } : null),
    funny(g, x, y, face) {
      // Googly eyes over his coal eyes, and a tongue.
      for (const ex of [2, 4]) {
        const px = x + mx(head.x + ex, face) - 1;
        const py = y + head.y + 1;
        g.fillStyle = '#ffffff';
        g.fillRect(px, py, 3, 3);
        g.fillStyle = '#111111';
        g.fillRect(px + 1 + (ex === 2 ? 0 : 1), py + 1, 1, 1);
      }
      g.fillStyle = '#f3a3a0';
      g.fillRect(x + mx(head.x + 3, face), y + head.y + 4, 1, 2);
    },
  };
}

let game: RetroGame | null = null;

export async function mount(container: HTMLElement, ctx: DayContext) {
  const deerName = pick(ctx.content.reindeerNames).toUpperCase();
  const [deerR, carrot, golden, coal] = await Promise.all([
    loadSprite('day03-reindeer', 32, 24, deerArt),
    loadSprite('day03-carrot', 8, 14, carrotArt('#e88a3a', '#9cbf8a')),
    loadSprite('day03-golden-carrot', 8, 14, carrotArt('#edc76a', '#fff4dc')),
    loadSprite('day03-coal', 10, 9, coalArt),
  ]);
  if (!container.isConnected) return; // left the page while sprites loaded
  const built = snowmanSprite();
  const cast: Record<Who, Catcher | null> = { reindeer: reindeer(deerR), snowman: built && snowman(built) };
  let who: Who = load<Who>(KEYS.catcher, 'reindeer') === 'snowman' && cast.snowman ? 'snowman' : 'reindeer';
  let me = cast[who]!;
  const name = () => (who === 'snowman' ? 'YOUR SNOWMAN' : deerName);
  const sprite: Record<Kind, HTMLCanvasElement> = { carrot, golden, coal };
  const scenery = paintScenery();

  const deer = { x: W / 2 - 16, y: GROUND - 24, w: 32, h: 24, face: 1 };
  const fitCatcher = () => {
    const cx = deer.x + deer.w / 2;
    deer.w = me.right.width;
    deer.h = me.right.height;
    deer.x = Math.max(2, Math.min(W - deer.w - 2, cx - deer.w / 2));
    deer.y = GROUND - deer.h;
  };
  fitCatcher();
  let items: Item[] = [];
  let popups: Popup[] = [];
  let score = 0;
  let caught = 0;
  let elapsed = 0;
  let spawn = 0;
  let funny = 0;
  let best = load<number>(KEYS.reindeerBest, 0);
  let newBest = false;

  function addItem() {
    const d = elapsed / ROUND;
    const r = Math.random();
    const kind: Kind = r < 0.1 ? 'golden' : r < 0.28 ? 'coal' : 'carrot';
    const s = sprite[kind];
    items.push({ kind, x: rand(8, W - 8 - s.width), y: 10, w: s.width, h: s.height, vy: 42 + 58 * d + rand(0, 14), sway: rand(0, 6) });
  }

  function popup(text: string, color: string) {
    popups.push({ x: deer.x + deer.w / 2, y: deer.y - 6, text, color, life: 0.9 });
  }

  game = new RetroGame({
    container,
    title: who === 'snowman' ? 'SNOWMAN CATCH' : 'REINDEER CATCH',
    controls: ['ARROWS OR A / D TO MOVE'],
    hooks: {
      reset() {
        items = [];
        popups = [];
        score = 0;
        caught = 0;
        elapsed = 0;
        spawn = 0.6;
        funny = 0;
        newBest = false;
        deer.x = W / 2 - deer.w / 2;
      },
      update(dt, input) {
        elapsed += dt;
        const d = Math.min(1, elapsed / ROUND);
        const dir = input.axisX();
        if (dir) deer.face = dir;
        deer.x = Math.max(2, Math.min(W - deer.w - 2, deer.x + dir * (130 + 40 * d) * dt));
        funny = Math.max(0, funny - dt);

        spawn -= dt;
        if (spawn <= 0) {
          addItem();
          spawn = 0.95 - 0.5 * d;
        }
        const mouth = me.mouth(deer.x, deer.y, deer.face);
        for (const it of items) {
          it.y += it.vy * dt;
          if (hits(mouth, it)) {
            it.y = 999;
            if (it.kind === 'carrot') {
              score += 1;
              caught += 1;
              sfx.coin();
              popup('+1', '#f6eedd');
            } else if (it.kind === 'golden') {
              score += 5;
              caught += 1;
              sfx.bonus();
              popup('+5 WOW!', '#edc76a');
            } else {
              funny = 1.2;
              sfx.silly();
              popup('BLEH!', '#9cbf8a');
            }
          }
        }
        items = items.filter((it) => it.y < GROUND);
        for (const p of popups) {
          p.y -= 22 * dt;
          p.life -= dt;
        }
        popups = popups.filter((p) => p.life > 0);
      },
      idle(dt) {
        for (const it of items) it.y += 10 * dt;
      },
      isOver: () => elapsed >= ROUND,
      onEnd() {
        if (score > best) {
          newBest = best > 0;
          best = score;
          save(KEYS.reindeerBest, best);
        }
        ctx.complete();
      },
      hud: () => ({ left: `CARROTS ${score}`, right: `TIME ${Math.max(0, Math.ceil(ROUND - elapsed))}` }),
      titleLines: () => [who === 'snowman' ? 'SNOWMAN CATCH' : 'REINDEER CATCH', `STARRING ${name()}`, '', 'CATCH THE CARROTS!', 'GOLDEN ONES = +5'],
      endLines: () => [
        "TIME'S UP!",
        `${name()} ${who === 'snowman' ? 'GOT' : 'ATE'} ${score}!`,
        pick([ctx.content.reindeerCheers[score % ctx.content.reindeerCheers.length]]).toUpperCase(),
        newBest ? 'NEW BEST SCORE!' : best ? `BEST: ${best}` : '',
      ],
      render(g, phase: Phase, t) {
        g.drawImage(scenery, 0, 0);
        for (const it of items) {
          const x = Math.round(it.x + Math.sin(it.y / 14 + it.sway) * 1.5);
          g.drawImage(sprite[it.kind], x, Math.round(it.y));
          if (it.kind === 'golden' && Math.floor(t * 6) % 2 === 0) {
            g.fillStyle = '#fff4dc';
            g.fillRect(x - 2, Math.round(it.y) + 2, 1, 1);
            g.fillRect(x + it.w + 1, Math.round(it.y) + 8, 1, 1);
          }
        }
        // Nose glows brighter as the score rises.
        const nose = me.nose(deer.x, deer.y, deer.face);
        if (nose) {
          const power = Math.min(1, score / 40);
          const { x: nx, y: ny } = nose;
          const r = 4 + 14 * power;
          const glow = g.createRadialGradient(nx, ny, 0, nx, ny, r);
          glow.addColorStop(0, `rgba(240,110,80,${0.5 + 0.45 * power})`);
          glow.addColorStop(1, 'rgba(226,81,59,0)');
          g.save();
          g.globalCompositeOperation = 'lighter';
          g.fillStyle = glow;
          g.fillRect(nx - r, ny - r, r * 2, r * 2);
          g.restore();
        }

        const bob = phase === 'playing' && Math.floor(t * 8) % 2 === 0 ? 1 : 0;
        const dx = Math.round(deer.x);
        const dy = Math.round(deer.y) - bob;
        g.drawImage(deer.face > 0 ? me.right : me.left, dx, dy);
        if (funny > 0) me.funny(g, dx, dy, deer.face);
        switcher.sync(phase);

        g.font = '8px "Press Start 2P", monospace';
        g.textAlign = 'center';
        g.textBaseline = 'top';
        for (const p of popups) {
          g.fillStyle = '#000';
          g.fillText(p.text, Math.round(p.x) + 1, Math.round(p.y) + 1);
          g.fillStyle = p.color;
          g.fillText(p.text, Math.round(p.x), Math.round(p.y));
        }
      },
    },
  });

  // The switch on the cabinet: reindeer or snowman. Only between rounds.
  const switcher = catcherSwitch(container, who, !!cast.snowman, (next) => {
    who = next;
    me = cast[who]!;
    save(KEYS.catcher, who);
    fitCatcher();
    const marquee = container.querySelector('.marquee span');
    if (marquee) marquee.textContent = who === 'snowman' ? 'SNOWMAN CATCH' : 'REINDEER CATCH';
    game?.canvas.focus({ preventScroll: true });
  });

  await game.start();
}

function catcherSwitch(container: HTMLElement, who: Who, hasSnowman: boolean, onPick: (who: Who) => void) {
  const panel = container.querySelector('.panel');
  const wrap = document.createElement('div');
  wrap.className = 'catcher-switch';
  wrap.setAttribute('role', 'radiogroup');
  wrap.setAttribute('aria-label', 'Who catches the carrots');
  const buttons = (['reindeer', 'snowman'] as Who[]).map((id) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = id.toUpperCase();
    b.setAttribute('role', 'radio');
    b.dataset.who = id;
    if (id === 'snowman' && !hasSnowman) {
      b.disabled = true;
      b.title = 'Build a snowman on Day 2 first';
    }
    b.addEventListener('click', () => {
      if (b.disabled) return;
      who = id;
      mark();
      onPick(id);
    });
    return b;
  });
  const mark = () => buttons.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.who === who)));
  mark();
  wrap.append(...buttons);
  panel?.append(wrap);
  let playing = false;
  return {
    /** Locks the switch while a round is on. */
    sync(phase: Phase) {
      if ((phase === 'playing') === playing) return;
      playing = phase === 'playing';
      wrap.classList.toggle('locked', playing);
      buttons.forEach((b) => (b.disabled = playing || (b.dataset.who === 'snowman' && !hasSnowman)));
    },
  };
}

function drawFunnyFace(g: CanvasRenderingContext2D, x: number, y: number, face: number) {
  // Silly face over the head: big googly eyes and a tongue.
  const hx = face > 0 ? x + 18 : x + 6;
  g.fillStyle = '#ffffff';
  g.fillRect(hx, y + 4, 4, 4);
  g.fillRect(hx + 5, y + 4, 4, 4);
  g.fillStyle = '#111111';
  g.fillRect(hx + 1, y + 6, 2, 2);
  g.fillRect(hx + 6, y + 5, 2, 2);
  g.fillStyle = '#f3a3a0';
  const tx = face > 0 ? x + 22 : x + 7;
  g.fillRect(tx, y + 11, 4, 4);
  g.fillRect(tx + 1, y + 15, 2, 1);
}

function paintScenery(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#132a1c');
  sky.addColorStop(1, '#2d5a3a');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  // Little folk stars: plus shapes in butter and cream.
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(Math.random() * W);
    const y = Math.floor(Math.random() * 140);
    g.fillStyle = i % 3 ? '#f6eedd' : '#edc76a';
    g.fillRect(x, y, 1, 1);
    if (i % 4 === 0) {
      g.fillRect(x - 1, y, 3, 1);
      g.fillRect(x, y - 1, 1, 3);
    }
  }
  g.fillStyle = '#f6eedd';
  g.fillRect(262, 28, 18, 18);
  g.fillRect(260, 30, 22, 14);
  g.fillStyle = '#e3d6b8';
  for (let x = 0; x < W; x++) g.fillRect(x, 170 + Math.round(Math.sin(x / 30) * 10), 1, H);
  for (const tx of [30, 80, 230, 290]) {
    g.fillStyle = '#9cbf8a';
    for (let r = 0; r < 18; r++) g.fillRect(tx - Math.floor(r / 2), 150 + r, r + 1, 1);
    g.fillStyle = '#c3402e';
    g.fillRect(tx - 3, 158, 1, 1);
    g.fillRect(tx + 2, 163, 1, 1);
    g.fillStyle = '#8a5a35';
    g.fillRect(tx - 1, 168, 3, 5);
  }
  g.fillStyle = '#efe3c8';
  g.fillRect(0, GROUND, W, H - GROUND);
  g.fillStyle = '#f6eedd';
  for (let x = 0; x < W; x += 6) g.fillRect(x, GROUND - (x % 12 === 0 ? 1 : 0), 6, 1);
  return c;
}

export function unmount() {
  game?.destroy();
  game = null;
}
