import house from '../../data/house.json';
import type { DayContext } from '../types';
import { RetroGame, type Phase } from '../../engine/retro';
import { loadSprite, pixelArt } from '../../engine/sprites';
import { HOUSE_W, houseSnapshot } from '../../lib/house';
import { emptyLights, renderLights, type LightsState } from '../../lib/lights';
import { pick, rand } from '../../lib/dom';
import { sfx, tone, note } from '../../lib/sound';
import { load, save, KEYS } from '../../lib/storage';

const W = 320;
const H = 240;
const FLIGHT = 90; // seconds before heading home
const SACK = 30;
const BEST = 'day11.best';
const BULBS = ['#e2513b', '#f5d27a', '#a8d394', '#f7c3b8', '#fff4dc', '#eaa45c'];
const ROOFS = ['#c3402e', '#2d5a3a', '#d6a874', '#6f9a63', '#9e2f20'];

// Top-down: two reindeer pulling the sleigh, Santa and his sack inside.
const sleighArt = pixelArt(
  [
    '.d..d..d..d.',
    '..dd....dd..',
    '..nb....bb..',
    '..bb....bb..',
    '.bbbb..bbbb.',
    '.bbbb..bbbb.',
    '.bbbb..bbbb.',
    '..b.b..b.b..',
    '...y....y...',
    '...y....y...',
    '.gyyyyyyyyg.',
    'grrrrrrrrrrg',
    'grwwwwwwwwrg',
    'grrwkrrsssrg',
    'grrkkrrsssrg',
    '.gggggggggg.',
  ],
  { d: '#d6a874', n: '#e2513b', b: '#8a5a35', y: '#edc76a', g: '#edc76a', r: '#c3402e', w: '#f6eedd', k: '#9e2f20', s: '#a8693c' },
);
const presentArt = pixelArt(
  ['.y..y.', '..yy..', 'rryrrr', 'yyyyyy', 'rryrrr', 'rryrrr'],
  { r: '#c3402e', y: '#edc76a' },
);
const cookieArt = pixelArt(
  ['..ccc..', '.cckcc.', 'ccccckc', 'ckccccc', 'cccckcc', '.ckccc.', '..ccc..'],
  { c: '#d6a874', k: '#5a3a22' },
);
const starArt = pixelArt(
  ['....y....', '....y....', '...yyy...', 'yyyywyyyy', '.yyyyyyy.', '..yyyyy..', '..yy.yy..', '.yy...yy.', '.y.....y.'],
  { y: '#edc76a', w: '#fff4dc' },
);
const bellArt = pixelArt(
  ['...gg...', '..yyyy..', '.yywyyy.', '.ywyyyy.', '.yyyyyy.', 'yyyyyyyy', 'yyyyyyyy', '...rr...'],
  { y: '#edc76a', w: '#fff4dc', g: '#6f9a63', r: '#c3402e' },
);
const cloudArt = pixelArt(
  ['.....cccc.......', '...cccccccc.....', '..cccccccccccc..', '.cccccccccccccc.', 'cccccccccccccccc', 'ccccccccccccccc.', '.cccccccccccc...', '...cccccc.......'],
  { c: '#dfe7ee' },
);
// Side view, for the ending: the sleigh parked on our roof.
const parkedArt = pixelArt(
  ['....kk......', '...kwwk.....', '...kffk..ss.', '..rrrrrr.sss', 'grrrrrrrrrrg', '.grrrrrrrrg.', '..g......g..', '.gggggggggg.'],
  { k: '#c3402e', w: '#f6eedd', f: '#f3c9c0', s: '#a8693c', r: '#c3402e', g: '#edc76a' },
);

type Kind = 'cookie' | 'star' | 'bell' | 'cloud';
interface Roof {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  cx: number; // chimney centre, relative to the roof
  cy: number;
  done: boolean;
  home?: boolean;
}
interface Thing {
  kind: Kind;
  x: number;
  y: number;
  w: number;
  h: number;
  got: boolean;
}
interface Drop {
  roof: Roof;
  t: number;
}
interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}
interface Tree {
  x: number;
  y: number;
  r: number;
}

let game: RetroGame | null = null;

export async function mount(container: HTMLElement, ctx: DayContext) {
  const lights = load<LightsState>(KEYS.lights, emptyLights());
  const lit = load<string[]>(KEYS.rooms, []);
  const [sleigh, present, cookie, star, bell, cloud, parked, front] = await Promise.all([
    loadSprite('day11-sleigh', 24, 32, sleighArt),
    loadSprite('day11-present', 10, 10, presentArt),
    loadSprite('day11-cookie', 10, 10, cookieArt),
    loadSprite('day11-star', 12, 12, starArt),
    loadSprite('day11-bell', 11, 11, bellArt),
    loadSprite('day11-cloud', 44, 22, cloudArt),
    loadSprite('day11-sleigh', 24, 16, parkedArt),
    houseSnapshot(230, lit, (g) => renderLights(g, lights)),
  ]);
  if (!container.isConnected) return;
  const sprites: Record<Kind, HTMLCanvasElement> = { cookie, star, bell, cloud };
  const ending = paintEnding(front);

  const santa = { x: W / 2 - 12, y: 170, w: 24, h: 32 };
  let roofs: Roof[] = [];
  let things: Thing[] = [];
  let trees: Tree[] = [];
  let drops: Drop[] = [];
  let popups: Popup[] = [];
  let flakes: { x: number; y: number; s: number }[] = [];
  let score = 0;
  let sack = SACK;
  let delivered = 0;
  let elapsed = 0;
  let speed = 40;
  let travelled = 0;
  let nextRow = 0;
  let wobble = 0;
  let homeward = false;
  let landed = 0; // seconds since the last present went down our chimney
  let best = load<number>(BEST, 0);
  let newBest = false;

  function addRow() {
    const lanes = [0, 1, 2].sort(() => Math.random() - 0.5).slice(0, Math.random() < 0.55 ? 2 : 1);
    for (const lane of [0, 1, 2]) {
      const left = 10 + lane * 104;
      if (lanes.includes(lane)) {
        const w = Math.round(rand(46, 66));
        const hh = Math.round(rand(30, 40));
        const x = Math.round(left + rand(0, 96 - w));
        roofs.push({ x, y: -hh - 6, w, h: hh, color: pick(ROOFS), cx: Math.round(rand(10, w - 10)), cy: Math.round(rand(8, hh - 8)), done: false });
      } else {
        const r = Math.random();
        const kind: Kind | null = r < 0.38 ? 'cookie' : r < 0.5 ? 'star' : r < 0.58 ? 'bell' : r < 0.72 ? 'cloud' : null;
        if (kind) {
          const s = sprites[kind];
          things.push({ kind, x: Math.round(left + rand(4, 92 - s.width)), y: -s.height - 10, w: s.width, h: s.height, got: false });
        } else trees.push({ x: left + rand(20, 76), y: -20, r: rand(6, 10) });
      }
    }
    if (Math.random() < 0.5) trees.push({ x: rand(4, W - 4), y: -60, r: rand(4, 7) });
  }

  function addHome() {
    // Our house: bigger, with its chimney where house.json puts it.
    const w = 130;
    const hh = 64;
    const x = W / 2 - w / 2;
    roofs.push({ x, y: -hh - 30, w, h: hh, color: '#2d5a3a', cx: Math.round((house.chimney.x / HOUSE_W) * w), cy: 14, done: false, home: true });
  }

  function popup(x: number, y: number, text: string, color: string) {
    popups.push({ x, y, text, color, life: 1 });
  }
  const jingle = () => ['E6', 'G6', 'E6', 'C7'].forEach((n, i) => tone(note(n), 0.18, { type: 'triangle', vol: 0.06, when: i * 0.07 }));

  game = new RetroGame({
    container,
    title: "SANTA'S NIGHT FLIGHT",
    controls: ['A / D TO STEER', 'W / S FAST OR SLOW'],
    hooks: {
      endShowcase: true,
      reset() {
        roofs = [];
        things = [];
        trees = Array.from({ length: 14 }, () => ({ x: rand(4, W - 4), y: rand(0, H), r: rand(4, 9) }));
        drops = [];
        popups = [];
        score = 0;
        sack = SACK;
        delivered = 0;
        elapsed = 0;
        speed = 40;
        travelled = 0;
        nextRow = 0;
        wobble = 0;
        homeward = false;
        landed = 0;
        newBest = false;
        santa.x = W / 2 - santa.w / 2;
      },
      update(dt, input) {
        elapsed += dt;
        const target = homeward ? 34 : 40 + input.axisY() * -22;
        speed += (target - speed) * Math.min(1, dt * 3);
        const dy = speed * dt;
        travelled += dy;
        wobble = Math.max(0, wobble - dt);

        // Steering. Heading home, the reindeer know the way and drift towards our chimney.
        const home = roofs.find((r) => r.home);
        let vx = input.axisX() * 120;
        if (home && !home.done) vx += Math.max(-80, Math.min(80, (home.x + home.cx - (santa.x + santa.w / 2)) * 3));
        santa.x = Math.max(2, Math.min(W - santa.w - 2, santa.x + vx * dt));
        santa.y = 170 - (speed - 40) * 0.6;

        if (!homeward && (elapsed >= FLIGHT || sack === 0)) {
          homeward = true;
          addHome();
          popup(W / 2, 90, 'TIME TO GO HOME!', '#edc76a');
        }
        if (!homeward && travelled >= nextRow) {
          addRow();
          nextRow = travelled + 62;
        }

        for (const r of roofs) r.y += dy;
        for (const t of things) t.y += dy;
        for (const t of trees) t.y += dy;
        for (const p of popups) {
          p.y += dy * 0.3 - 18 * dt;
          p.life -= dt;
        }

        // Chimneys: a present drops all by itself when Santa flies over one.
        const sx = santa.x + santa.w / 2;
        const sy = santa.y + santa.h * 0.7;
        for (const r of roofs) {
          if (r.done) continue;
          const cx = r.x + r.cx;
          const cy = r.y + r.cy;
          if (Math.abs(cx - sx) < (r.home ? 40 : 15) && Math.abs(cy - sy) < 8 && (sack > 0 || r.home)) {
            r.done = true;
            if (!r.home) sack--;
            delivered++;
            drops.push({ roof: r, t: 0 });
            score += r.home ? 25 : 10;
            sfx.coin();
            popup(cx, cy - 10, r.home ? 'HOME! +25' : '+10', r.home ? '#edc76a' : '#f6eedd');
          }
        }
        for (const d of drops) d.t += dt;
        drops = drops.filter((d) => d.t < 0.45);

        const sbox = { x: santa.x + 2, y: santa.y + 2, w: santa.w - 4, h: santa.h - 4 };
        for (const t of things) {
          if (t.got || t.x > sbox.x + sbox.w || t.x + t.w < sbox.x || t.y > sbox.y + sbox.h || t.y + t.h < sbox.y) continue;
          t.got = true;
          if (t.kind === 'cookie') {
            score += 5;
            sfx.pop();
            popup(t.x + 4, t.y, 'YUM +5', '#d6a874');
          } else if (t.kind === 'star') {
            score += 15;
            sfx.bonus();
            popup(t.x + 4, t.y, 'STAR +15', '#edc76a');
          } else if (t.kind === 'bell') {
            score += 20;
            jingle();
            popup(t.x + 4, t.y, 'JINGLE +20', '#9cbf8a');
          } else {
            t.got = false; // clouds stay put; they just make the sleigh wobble
            if (wobble < 0.3) sfx.bump();
            wobble = 0.9;
          }
        }

        roofs = roofs.filter((r) => r.y < H + 10);
        things = things.filter((t) => t.y < H + 10 && !(t.got && t.kind !== 'cloud'));
        trees = trees.filter((t) => t.y < H + 12);
        popups = popups.filter((p) => p.life > 0);
        if (home?.done) landed += dt;
      },
      idle(dt) {
        if (flakes.length < 40) flakes.push({ x: rand(0, W), y: -4, s: rand(10, 24) });
        for (const f of flakes) {
          f.y += f.s * dt;
          f.x += Math.sin(f.y / 20) * 0.2;
        }
        flakes = flakes.filter((f) => f.y < H);
      },
      isOver: () => landed > 1.4,
      onEnd() {
        if (score > best) {
          newBest = best > 0;
          best = score;
          save(BEST, best);
        }
        ctx.say(`Merry Christmas Eve! You delivered ${delivered} presents and scored ${score} points!`);
        ctx.complete();
      },
      hud: () => ({ left: `SCORE ${score}`, right: `SACK ${sack}` }),
      titleLines: () => ["SANTA'S FLIGHT", '', 'FLY OVER CHIMNEYS', 'PRESENTS DROP BY MAGIC!', '', 'COOKIES +5', 'STARS +15  BELLS +20'],
      endLines: () => ['MERRY CHRISTMAS EVE!', `SCORE ${score}  -  ${delivered} PRESENTS`, newBest ? 'NEW BEST SCORE!' : best ? `BEST ${best}` : ''],
      render(g, phase: Phase, t) {
        if (phase === 'ended') {
          drawEnding(g, t);
          return;
        }
        drawTown(g, t);
      },
    },
  });

  function drawTown(g: CanvasRenderingContext2D, t: number) {
    g.fillStyle = '#e9e1cd';
    g.fillRect(0, 0, W, H);
    // Snowy streets scroll by.
    g.fillStyle = '#d9cfb6';
    const off = travelled % 124;
    for (let y = off - 124; y < H; y += 124) g.fillRect(0, Math.round(y), W, 10);
    g.fillRect(98, 0, 10, H);
    g.fillRect(212, 0, 10, H);
    for (const tr of trees) {
      g.fillStyle = '#c9bfa5';
      g.beginPath();
      g.arc(Math.round(tr.x + 2), Math.round(tr.y + 2), tr.r, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#6f9a63';
      g.beginPath();
      g.arc(Math.round(tr.x), Math.round(tr.y), tr.r, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f6eedd';
      g.fillRect(Math.round(tr.x - tr.r / 3), Math.round(tr.y - tr.r / 2), Math.ceil(tr.r / 2), 2);
    }
    for (const r of roofs) drawRoof(g, r, t);
    for (const th of things) if (th.kind !== 'cloud') drawBobbing(g, th, t);
    for (const d of drops) {
      const k = 1 - d.t / 0.45;
      const sz = Math.max(2, Math.round(10 * k));
      const x = d.roof.x + d.roof.cx;
      const y = d.roof.y + d.roof.cy;
      g.drawImage(present, Math.round(x - sz / 2), Math.round(y - sz / 2 - 6 * k), sz, sz);
    }
    // Sleigh, with a soft shadow on the snow below.
    const wob = wobble > 0 ? Math.sin(t * 30) * 3 * wobble : 0;
    g.fillStyle = '#0000001c';
    g.fillRect(Math.round(santa.x + 6), Math.round(santa.y + 24), 18, 10);
    g.drawImage(sleigh, Math.round(santa.x + wob), Math.round(santa.y));
    g.globalAlpha = 0.85;
    for (const th of things) if (th.kind === 'cloud') g.drawImage(cloud, Math.round(th.x), Math.round(th.y));
    g.globalAlpha = 1;
    g.font = '8px "Press Start 2P", monospace';
    g.textAlign = 'center';
    g.textBaseline = 'top';
    for (const p of popups) {
      g.fillStyle = '#000';
      g.fillText(p.text, Math.round(p.x) + 1, Math.round(p.y) + 1);
      g.fillStyle = p.color;
      g.fillText(p.text, Math.round(p.x), Math.round(p.y));
    }
  }

  function drawBobbing(g: CanvasRenderingContext2D, th: Thing, t: number) {
    const bob = Math.round(Math.sin(t * 4 + th.x) * 1.5);
    g.drawImage(sprites[th.kind], Math.round(th.x), Math.round(th.y) + bob);
    if (th.kind !== 'cookie' && Math.floor(t * 5 + th.x) % 3 === 0) {
      g.fillStyle = '#fff4dc';
      g.fillRect(Math.round(th.x) - 2, Math.round(th.y) + 2, 1, 1);
    }
  }

  function drawRoof(g: CanvasRenderingContext2D, r: Roof, t: number) {
    const x = Math.round(r.x);
    const y = Math.round(r.y);
    if (r.home) {
      // Warm window light spilling onto the snow from each room lit on Day 10.
      lit.forEach((_, i) => {
        const gx = x + 12 + (i * (r.w - 24)) / Math.max(1, lit.length - 1 || 1);
        const glow = g.createRadialGradient(gx, y + r.h + 6, 0, gx, y + r.h + 6, 16);
        glow.addColorStop(0, '#f5d27acc');
        glow.addColorStop(1, '#f5d27a00');
        g.fillStyle = glow;
        g.fillRect(gx - 16, y + r.h - 10, 32, 32);
      });
    }
    g.fillStyle = '#00000022';
    g.fillRect(x + 3, y + 3, r.w, r.h);
    g.fillStyle = r.color;
    g.fillRect(x, y, r.w, r.h);
    // Snow on the roof, with a ridge down the middle.
    g.fillStyle = '#f6eedd';
    g.fillRect(x + 2, y + 2, r.w - 4, Math.floor(r.h / 2) - 3);
    for (let i = x + 2; i < x + r.w - 2; i += 4) g.fillRect(i, y + Math.floor(r.h / 2) - 1, 2, ((i / 4) | 0) % 2 ? 3 : 1);
    g.fillStyle = '#00000030';
    g.fillRect(x, y + Math.floor(r.h / 2), r.w, 1);
    if (r.home) {
      // Day 1 lights around the edge of our roof.
      const on = lights.on && lights.strands.length > 0;
      if (lights.strands.length) {
        let n = 0;
        const bulb = (bx: number, by: number) => {
          const c = BULBS[n++ % BULBS.length];
          const blink = Math.floor(t * 2 + n) % 3 !== 0;
          g.fillStyle = on && blink ? c : '#5e6b5a';
          g.fillRect(bx - 1, by - 1, 3, 3);
          if (on && blink) {
            g.fillStyle = c + '55';
            g.fillRect(bx - 2, by - 2, 5, 5);
          }
        };
        for (let i = x + 2; i <= x + r.w - 2; i += 7) (bulb(i, y), bulb(i, y + r.h));
        for (let j = y + 7; j < y + r.h - 3; j += 7) (bulb(x, j), bulb(x + r.w, j));
      }
      g.font = '8px "Press Start 2P", monospace';
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.fillStyle = '#000';
      g.fillText('OUR HOUSE', x + r.w / 2 + 1, y + r.h - 15);
      g.fillStyle = '#edc76a';
      g.fillText('OUR HOUSE', x + r.w / 2, y + r.h - 16);
    }
    // Chimney: glows once its present is delivered.
    const cx = x + r.cx;
    const cy = y + r.cy;
    g.fillStyle = '#9e2f20';
    g.fillRect(cx - 5, cy - 5, 10, 10);
    g.fillStyle = r.done ? '#f5d27a' : '#2b2218';
    g.fillRect(cx - 3, cy - 3, 6, 6);
    if (!r.done) {
      g.fillStyle = '#ffffff55';
      const puff = (t * 1.5 + r.x) % 1;
      g.fillRect(Math.round(cx - 2 + puff * 6), Math.round(cy - 8 - puff * 10), 4, 4);
    } else if (Math.floor(t * 4) % 2) {
      g.fillStyle = '#fff4dc';
      g.fillRect(cx - 7, cy - 7, 1, 1);
      g.fillRect(cx + 6, cy + 5, 1, 1);
    }
  }

  function drawEnding(g: CanvasRenderingContext2D, t: number) {
    g.drawImage(ending.canvas, 0, 0);
    // Santa's sleigh parked by our chimney, and the moon smiling down.
    const { chimney } = ending;
    g.drawImage(parked, Math.round(chimney.x - 30), Math.round(chimney.y - 10 + (Math.floor(t * 2) % 2)));
    g.fillStyle = '#f6eedd';
    for (const f of flakes) g.fillRect(Math.round(f.x), Math.round(f.y), 1, 1);
  }

  await game.start();
}

/** The ending backdrop: our house (with its lights) on a snowy night, in chunky pixels. */
function paintEnding(front: HTMLCanvasElement | null) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#132a1c');
  sky.addColorStop(1, '#2d5a3a');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 30; i++) {
    g.fillStyle = i % 3 ? '#f6eedd' : '#edc76a';
    g.fillRect(Math.floor(Math.random() * W), Math.floor(Math.random() * 120), 1, 1);
  }
  g.fillStyle = '#f6eedd';
  g.fillRect(276, 84, 16, 16);
  g.fillRect(274, 86, 20, 12);
  g.fillStyle = '#efe3c8';
  g.fillRect(0, H - 22, W, 22);
  let chimney = { x: W / 2 + 40, y: 120 };
  if (front) {
    // Shrink to chunky pixels, then draw it big.
    const small = document.createElement('canvas');
    small.width = Math.round(front.width / 1.5);
    small.height = Math.round(front.height / 1.5);
    const sg = small.getContext('2d')!;
    sg.imageSmoothingQuality = 'high';
    sg.drawImage(front, 0, 0, small.width, small.height);
    const scale = 1.5;
    const dw = small.width * scale;
    const dh = small.height * scale;
    const dx = Math.round((W - dw) / 2);
    const dy = Math.round(H - dh + 4);
    g.imageSmoothingEnabled = false;
    g.drawImage(small, dx, dy, dw, dh);
    chimney = { x: dx + (house.chimney.x / HOUSE_W) * dw, y: dy + (house.chimney.y / house.viewBox[1]) * dh };
  }
  return { canvas: c, chimney };
}

export function unmount() {
  game?.destroy();
  game = null;
}
