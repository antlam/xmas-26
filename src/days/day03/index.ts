import type { DayContext } from '../types';
import { RetroGame, type Phase } from '../../engine/retro';
import { hits, type Box } from '../../engine/collide';
import { loadSprite, pixelArt, flipped } from '../../engine/sprites';
import { pick, rand } from '../../lib/dom';
import { sfx } from '../../lib/sound';
import { load, save, KEYS } from '../../lib/storage';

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

let game: RetroGame | null = null;

export async function mount(container: HTMLElement, ctx: DayContext) {
  const name = pick(ctx.content.reindeerNames).toUpperCase();
  const [deerR, carrot, golden, coal] = await Promise.all([
    loadSprite('day03-reindeer', 32, 24, deerArt),
    loadSprite('day03-carrot', 8, 14, carrotArt('#e88a3a', '#9cbf8a')),
    loadSprite('day03-golden-carrot', 8, 14, carrotArt('#edc76a', '#fff4dc')),
    loadSprite('day03-coal', 10, 9, coalArt),
  ]);
  if (!container.isConnected) return; // left the page while sprites loaded
  const deerL = flipped(deerR);
  const sprite: Record<Kind, HTMLCanvasElement> = { carrot, golden, coal };
  const scenery = paintScenery();

  const deer = { x: W / 2 - 16, y: GROUND - 24, w: 32, h: 24, face: 1 };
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
    title: 'REINDEER CATCH',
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
        const mouth: Box = { x: deer.x + 3, y: deer.y - 2, w: deer.w - 6, h: 14 };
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
        ctx.say(`${name} ate ${score} carrots! ${pick(ctx.content.reindeerCheers)}`);
        ctx.complete();
      },
      hud: () => ({ left: `CARROTS ${score}`, right: `TIME ${Math.max(0, Math.ceil(ROUND - elapsed))}` }),
      titleLines: () => ['REINDEER CATCH', `STARRING ${name}`, '', 'CATCH THE CARROTS!', 'GOLDEN ONES = +5'],
      endLines: () => [
        "TIME'S UP!",
        `${name} ATE ${score}!`,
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
        const power = Math.min(1, score / 40);
        const nx = deer.face > 0 ? deer.x + deer.w * NOSE.x : deer.x + deer.w * (1 - NOSE.x);
        const ny = deer.y + deer.h * NOSE.y;
        const r = 4 + 14 * power;
        const glow = g.createRadialGradient(nx, ny, 0, nx, ny, r);
        glow.addColorStop(0, `rgba(240,110,80,${0.5 + 0.45 * power})`);
        glow.addColorStop(1, 'rgba(226,81,59,0)');
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.fillStyle = glow;
        g.fillRect(nx - r, ny - r, r * 2, r * 2);
        g.restore();

        const bob = phase === 'playing' && Math.floor(t * 8) % 2 === 0 ? 1 : 0;
        const dx = Math.round(deer.x);
        const dy = Math.round(deer.y) - bob;
        g.drawImage(deer.face > 0 ? deerR : deerL, dx, dy);
        if (funny > 0) drawFunnyFace(g, dx, dy, deer.face);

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
  await game.start();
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
