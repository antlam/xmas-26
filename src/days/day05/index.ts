import type { DayContext } from '../types';
import { RetroGame, type Phase } from '../../engine/retro';
import { hits, type Box } from '../../engine/collide';
import { loadSprite } from '../../engine/sprites';
import { SPRITE_H, SPRITE_W } from '../day06/elf';
import { familySprite, loadNames, loadOutfits } from '../day06/family';
import { pick } from '../../lib/dom';
import { sfx } from '../../lib/sound';
import { load, save } from '../../lib/storage';
import { snowmanArt, presentsArt, fenceArt, cookieArt, santaHouseArt, snowballArt, iceArt } from './art';

const W = 320;
const H = 240;
const GROUND = 204; // top of the ground
const LEVEL_END = 6000; // x of Santa's house: about 65-80 s of running
const RUN = 96;
const JUMP_V = 255;
const GRAVITY = 720;
const TRIPS = 3; // bumps into obstacles before the run is over
const PALETTE = ['#c3402e', '#edc76a', '#9cbf8a', '#f6eedd', '#f3c9c0'];

type Kind = 'snowman' | 'ice' | 'snowball' | 'presents' | 'fence';
interface Obstacle extends Box {
  kind: Kind;
  vx: number;
  spin: number;
  bumped: boolean;
}
interface Cookie extends Box {
  got: boolean;
  bob: number;
}
interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

/** Small seeded random so every run has the same friendly level. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

let game: RetroGame | null = null;

export async function mount(container: HTMLElement, ctx: DayContext) {
  const [snowman, presents, fence, cookie, santaHouse, snowball, ice] = await Promise.all([
    loadSprite('day05-snowman', 16, 24, snowmanArt),
    loadSprite('day05-presents', 16, 20, presentsArt),
    loadSprite('day05-candy-cane-fence', 24, 14, fenceArt),
    loadSprite('day05-cookie', 10, 10, cookieArt),
    loadSprite('day05-santa-house', 78, 42, santaHouseArt),
    loadSprite('day05-snowball', 14, 14, snowballArt),
    loadSprite('day05-ice', 30, 4, iceArt),
  ]);
  if (!container.isConnected) return;
  // The runner is one of the family from Day 1 (Elf Yourselves), picked at random each round.
  const names = loadNames([...ctx.content.family.names, ctx.content.family.pet]).map((n) => n.toUpperCase());
  const runners = loadOutfits().map((o, i) => runnerSprite(familySprite(i, o)));
  let runner = 0;
  let resets = 0; // the engine resets once for the title, once when Space starts it, then once per replay
  const sprites: Record<Kind, HTMLCanvasElement> = { snowman, presents, fence, snowball, ice };
  const sky = paintSky();
  const hills = paintHills();

  const p = { x: 40, y: GROUND - 24, w: 16, h: 24, vx: 0, vy: 0, face: 1, ground: true, coyote: 0, buffer: 0, blink: 0, onIce: false };
  let obstacles: Obstacle[] = [];
  let cookies: Cookie[] = [];
  let popups: Popup[] = [];
  let got = 0;
  let cam = 0;
  let finished = 0; // seconds since reaching Santa's house
  let trips = 0;
  let fallen = 0; // seconds since the last trip ended the run
  let best = load<number>('day05.best', 0);

  function build() {
    const r = rng(1225);
    obstacles = [];
    cookies = [];
    for (let x = 360; x < LEVEL_END - 260; x += 170 + Math.floor(r() * 110)) {
      const kind = (['snowman', 'ice', 'snowball', 'presents', 'fence'] as Kind[])[Math.floor(r() * 5)];
      const s = sprites[kind];
      obstacles.push({ kind, x, y: GROUND - s.height + (kind === 'ice' ? 2 : 0), w: s.width, h: s.height, vx: 0, spin: 0, bumped: false });
      // An arc of cookies over each obstacle rewards a jump.
      if (kind !== 'ice') for (let i = 0; i < 3; i++) cookies.push({ x: x - 14 + i * 16, y: GROUND - 46 - (i === 1 ? 12 : 0), w: 10, h: 10, got: false, bob: r() * 6 });
      else for (let i = 0; i < 3; i++) cookies.push({ x: x + i * 12, y: GROUND - 18, w: 10, h: 10, got: false, bob: r() * 6 });
    }
  }

  function popup(text: string, color: string) {
    popups.push({ x: p.x + p.w / 2, y: p.y - 6, text, color, life: 0.9 });
  }

  game = new RetroGame({
    container,
    title: 'SNOW DAY DASH',
    controls: ['SPACE OR W TO JUMP'],
    hooks: {
      reset() {
        build();
        // Keep the one the title screen named; a new one for each replay.
        if (resets++ !== 1) runner = Math.floor(Math.random() * runners.length);
        p.h = runners[runner].height;
        Object.assign(p, { x: 40, y: GROUND - p.h, vx: 0, vy: 0, face: 1, ground: true, coyote: 0, buffer: 0, blink: 0 });
        popups = [];
        got = 0;
        cam = 0;
        finished = 0;
        trips = 0;
        fallen = 0;
      },
      update(dt, input) {
        if (fallen > 0) {
          // Out of tries: slide to a stop where they fell.
          fallen += dt;
          p.vx *= 0.9;
        } else if (finished > 0) {
          // Walk up to Santa's door and celebrate.
          finished += dt;
          p.vx = p.x < LEVEL_END + 30 ? 50 : 0;
          p.x += p.vx * dt;
          if (Math.floor(finished * 10) % 6 === 0 && Math.random() < 0.3) popup(pick(['YAY!', 'HOORAY!', 'WOO!']), pick(PALETTE));
        } else {
          // They run by themselves: the only control is jumping. Ice gives a little slide of extra speed.
          p.face = 1;
          const accel = p.ground ? 300 : 200;
          const target = p.onIce ? RUN * 1.35 : RUN;
          p.vx += Math.sign(target - p.vx) * Math.min(Math.abs(target - p.vx), accel * dt);

          // Jump with a little forgiveness: buffer early presses, allow late ones.
          p.buffer = input.pressed('action') || input.pressed('up') ? 0.12 : Math.max(0, p.buffer - dt);
          p.coyote = p.ground ? 0.1 : Math.max(0, p.coyote - dt);
          if (p.buffer > 0 && p.coyote > 0) {
            p.vy = -JUMP_V;
            p.ground = false;
            p.coyote = 0;
            p.buffer = 0;
            sfx.jump();
          }
        }
        p.vy += GRAVITY * dt;
        p.x = Math.max(0, p.x + p.vx * dt);
        p.y += p.vy * dt;
        if (p.y >= GROUND - p.h) {
          p.y = GROUND - p.h;
          p.vy = 0;
          p.ground = true;
        }
        p.blink = Math.max(0, p.blink - dt);

        p.onIce = false;
        for (const o of obstacles) {
          if (o.kind === 'snowball' && o.x - cam < W + 40) {
            o.vx = -26;
            o.spin += dt * 6;
          }
          o.x += o.vx * dt;
          if (!hits(p, o, 2)) continue;
          if (o.kind === 'ice') {
            if (p.ground) p.onIce = true;
            continue;
          }
          if (p.blink > 0 || finished || fallen || o.bumped) continue;
          // Stumble: a little wobble-hop and a blink. The third one ends the run.
          o.bumped = true;
          trips++;
          p.blink = 1.0;
          p.vx = 30;
          p.vy = -150;
          p.ground = false;
          sfx.bump();
          const left = TRIPS - trips;
          if (left > 0) popup(`${pick(['OOPS!', 'WHOA!', 'OOF!'])} ${left} LEFT`, '#f3c9c0');
          else {
            fallen = 0.001;
            popup('OH NO!', '#f3c9c0');
          }
        }
        for (const c of cookies) {
          if (!c.got && hits(p, c)) {
            c.got = true;
            got++;
            sfx.coin();
            popup('+1', '#edc76a');
          }
        }
        for (const pp of popups) {
          pp.y -= 24 * dt;
          pp.life -= dt;
        }
        popups = popups.filter((pp) => pp.life > 0);
        cam = Math.max(0, Math.min(LEVEL_END + 120 - W, p.x - 110));

        if (!finished && p.x > LEVEL_END - 6) {
          finished = 0.001;
          sfx.bonus();
        }
      },
      isOver: () => finished > 2.2 || fallen > 1.4,
      onEnd() {
        if (got > best) {
          best = got;
          save('day05.best', best);
        }
        ctx.complete();
      },
      hud: () => ({ left: `COOKIES ${got}`, right: `SANTA ${Math.max(0, Math.ceil((LEVEL_END - p.x) / 40))}M` }),
      titleLines: () => ['SNOW DAY DASH', `STARRING ${names[runner]}`, 'RUN TO SANTA\'S HOUSE!', 'SPACE TO JUMP AND GRAB COOKIES', `TRIP ${TRIPS} TIMES AND IT'S OVER`],
      endLines: () =>
        fallen > 0
          ? ['OOPS! 3 TRIPS!', `ONLY ${Math.max(0, Math.ceil((LEVEL_END - p.x) / 40))}M TO SANTA'S`, `COOKIES: ${got}`, 'TRY AGAIN!']
          : ['YOU MADE IT!', "WELCOME TO SANTA'S!", `COOKIES: ${got}`, best > got ? `BEST: ${best}` : 'GREAT RUNNING!'],
      render(g, phase: Phase, t) {
        g.drawImage(sky, 0, 0);
        const hx = -Math.round((cam * 0.25) % W);
        g.drawImage(hills, hx, 0);
        g.drawImage(hills, hx + W, 0);
        // Ground with an icing edge.
        g.fillStyle = '#efe3c8';
        g.fillRect(0, GROUND, W, H - GROUND);
        g.fillStyle = '#f6eedd';
        for (let x = -((cam | 0) % 8); x < W; x += 8) g.fillRect(x, GROUND - 1, 6, 3);
        g.fillStyle = '#d9cfb8';
        for (let x = -((cam | 0) % 40); x < W; x += 40) g.fillRect(x + 12, GROUND + 14, 6, 1);

        const sx = (x: number) => Math.round(x - cam);
        // Santa's house at the end.
        const houseX = sx(LEVEL_END - 10);
        if (houseX < W + 10) {
          g.drawImage(santaHouse, houseX, GROUND - santaHouse.height);
          if (Math.floor(t * 3) % 2 === 0) {
            g.fillStyle = '#edc76a';
            g.fillRect(houseX + 37, GROUND - santaHouse.height - 6, 3, 3);
          }
        }
        for (const o of obstacles) {
          const x = sx(o.x);
          if (x < -40 || x > W + 10) continue;
          if (o.kind === 'snowball') {
            g.save();
            g.translate(x + o.w / 2, Math.round(o.y + o.h / 2));
            g.rotate(o.spin);
            g.drawImage(snowball, -o.w / 2, -o.h / 2);
            g.restore();
          } else g.drawImage(sprites[o.kind], x, Math.round(o.y));
        }
        for (const c of cookies) {
          if (c.got) continue;
          const x = sx(c.x);
          if (x < -12 || x > W + 4) continue;
          g.drawImage(cookie, x, Math.round(c.y + Math.sin(t * 3 + c.bob) * 2));
        }
        if (!(p.blink > 0 && Math.floor(t * 12) % 2 === 0)) g.drawImage(runners[runner], sx(p.x), Math.round(p.y));

        // Progress bar to Santa's house.
        if (phase === 'playing') {
          g.fillStyle = '#16301f';
          g.fillRect(60, 19, 200, 4);
          g.fillStyle = '#edc76a';
          g.fillRect(60, 19, Math.round(200 * Math.min(1, p.x / LEVEL_END)), 4);
          g.fillStyle = '#c3402e';
          g.fillRect(258, 17, 4, 8);
          // Tries left: one heart each, grey once used. The newest lost one flashes.
          for (let i = 0; i < TRIPS; i++) {
            const lost = i >= TRIPS - trips;
            const flash = lost && i === TRIPS - trips && p.blink > 0 && Math.floor(t * 8) % 2 === 0;
            heart(g, 6 + i * 10, 20, lost && !flash ? '#4a5a4e' : '#e2513b');
          }
        }

        g.font = '8px "Press Start 2P", monospace';
        g.textAlign = 'center';
        g.textBaseline = 'top';
        for (const pp of popups) {
          g.fillStyle = '#000';
          g.fillText(pp.text, sx(pp.x) + 1, Math.round(pp.y) + 1);
          g.fillStyle = pp.color;
          g.fillText(pp.text, sx(pp.x), Math.round(pp.y));
        }
        if (phase === 'ended' || finished > 0) confetti(g, t);
      },
    },
  });
  await game.start();
}

const HEART = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
function heart(g: CanvasRenderingContext2D, x: number, y: number, color: string) {
  g.fillStyle = color;
  HEART.forEach((row, r) => [...row].forEach((ch, c) => ch === 'X' && g.fillRect(x + c, y + r, 1, 1)));
}

/** A family sprite cropped to what's drawn, so they stand on the ground and bump with their hat. */
function runnerSprite(sprite: { draw(g: CanvasRenderingContext2D): void }): HTMLCanvasElement {
  const full = document.createElement('canvas');
  full.width = SPRITE_W;
  full.height = SPRITE_H;
  const fg = full.getContext('2d', { willReadFrequently: true })!;
  sprite.draw(fg);
  const data = fg.getImageData(0, 0, SPRITE_W, SPRITE_H).data;
  let top = 0;
  let bottom = SPRITE_H - 1;
  const rowEmpty = (y: number) => {
    for (let x = 0; x < SPRITE_W; x++) if (data[(y * SPRITE_W + x) * 4 + 3]) return false;
    return true;
  };
  while (top < bottom && rowEmpty(top)) top++;
  while (bottom > top && rowEmpty(bottom)) bottom--;
  const c = document.createElement('canvas');
  c.width = SPRITE_W;
  c.height = bottom - top + 1;
  c.getContext('2d')!.drawImage(full, 0, -top);
  return c;
}

function confetti(g: CanvasRenderingContext2D, t: number) {
  for (let i = 0; i < 50; i++) {
    const x = (i * 37 + t * 25 * ((i % 3) + 1)) % W;
    const y = (i * 53 + t * 45 * ((i % 4) + 1)) % H;
    g.fillStyle = PALETTE[i % PALETTE.length];
    g.fillRect(Math.round(x), Math.round(y), 2, 3);
  }
}

function paintSky() {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#132a1c');
  grad.addColorStop(1, '#2d5a3a');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 30; i++) {
    g.fillStyle = i % 3 ? '#f6eedd' : '#edc76a';
    g.fillRect(Math.floor(Math.random() * W), Math.floor(Math.random() * 120), 1, 1);
  }
  g.fillStyle = '#f6eedd';
  g.fillRect(36, 26, 16, 16);
  g.fillRect(34, 28, 20, 12);
  return c;
}

function paintHills() {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#e3d6b8';
  for (let x = 0; x < W; x++) g.fillRect(x, 160 + Math.round(Math.sin((x / W) * Math.PI * 4) * 10), 1, H);
  for (const tx of [20, 70, 150, 210, 280]) {
    g.fillStyle = '#9cbf8a';
    for (let r = 0; r < 22; r++) g.fillRect(tx - Math.floor(r / 2), 136 + r, r + 1, 1);
    g.fillStyle = '#c3402e';
    g.fillRect(tx - 3, 148, 1, 1);
    g.fillRect(tx + 3, 152, 1, 1);
    g.fillStyle = '#8a5a35';
    g.fillRect(tx - 1, 158, 3, 5);
  }
  return c;
}

export function unmount() {
  game?.destroy();
  game = null;
}
