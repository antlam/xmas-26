import content from './data/content.json';
import house from './data/house.json';
import { isUnlocked, latestUnlocked, msUntil, sleepsUntil, unlockTime } from './config';
import { createPixelHouse } from './lib/pixelHouse';
import { pixelArt } from './engine/sprites';
import { pixelCanvas } from './lib/pixel';
// import { emptyLights, type LightsState } from './lib/lights';
import { h, svg } from './lib/dom';
import { startSnow } from './lib/snow';
import { sfx } from './lib/sound';
import { isOpened, load, KEYS } from './lib/storage';
import { soundToggle, toast } from './lib/ui';

const fmt = (n: number) => String(n).padStart(2, '0');

function countdownText(day: number): string {
  const sleeps = sleepsUntil(day);
  if (sleeps > 1) return `${sleeps} sleeps`;
  const ms = msUntil(day);
  const s = Math.floor(ms / 1000);
  return `${fmt(Math.floor(s / 3600))}:${fmt(Math.floor((s % 3600) / 60))}:${fmt(s % 60)}`;
}

// Pixel shapes for the doors ('#' is a filled pixel).
const LOCK = ['..###..', '.#...#.', '.#...#.', '#######', '###.###', '###.###', '#######'];
const TICK = ['......##', '.....##.', '##..##..', '.####...', '..##....'];
const CARET = ['#######', '.#####.', '..###..', '...#...'];

/** Draws a pixel shape as one path, each pixel `cell` units square. */
function pixels(rows: string[], cell: number, x: number, y: number, cls: string, parent: SVGElement) {
  let d = '';
  rows.forEach((row, py) => {
    for (let px = 0; px < row.length; px++) if (row[px] === '#') d += `M${x + px * cell} ${y + py * cell}h${cell}v${cell}h-${cell}z`;
  });
  return svg('path', { class: cls, d, 'shape-rendering': 'crispEdges' }, parent);
}

/** A little pixel moon with craters. */
function moon(): HTMLElement {
  const c = pixelCanvas(16, 16, 'moon');
  c.setAttribute('aria-hidden', 'true');
  pixelArt(
    [
      '.....cccccc.....',
      '...cccccccccc...',
      '..ccccccccccpc..',
      '.ccccppcccccccc.',
      '.cccpppccccccpc.',
      'cccccppcccccccpc',
      'ccccccccccccccpc',
      'cccccccccppccccp',
      'ccccccccpppcccpp',
      'cccpcccccppccccp',
      'ccppcccccccccccp',
      '.ccccccccccccpp.',
      '.cccccccccccpcp.',
      '..ccccccccccpp..',
      '...cccccccpcp...',
      '.....cccppp.....',
    ],
    { c: '#f6eedd', p: '#e3d6b8' },
  )(c.getContext('2d')!, 16, 16);
  return c;
}

export function mountHome(root: HTMLElement): () => void {
  const sound = soundToggle();
  const view = createPixelHouse('home-house');

  // Persisted creations from earlier days.
  // Hung lights are hidden here for now (too thick at this pixel size).
  // view.setLights(load<LightsState>(KEYS.lights, emptyLights()));
  view.setRooms(load<string[]>(KEYS.rooms, []));

  const snowCanvas = h('canvas', { class: 'snow', 'aria-hidden': 'true' });
  const stars = h('div', { class: 'stars', 'aria-hidden': 'true' });
  for (let i = 0; i < 46; i++) {
    const s = h('i');
    s.style.left = `${Math.random() * 100}%`;
    s.style.top = `${Math.random() * 45}%`;
    s.style.animationDelay = `${(Math.random() * 4).toFixed(2)}s`;
    const r = Math.random();
    s.className = r < 0.18 ? 'big' : r < 0.3 ? 'berry' : r < 0.5 ? 'cream' : '';
    stars.appendChild(s);
  }

  root.replaceChildren(
    h('div', { class: 'home' }, [
      stars,
      moon(),
      h('header', { class: 'home-bar' }, [
        h('div', {}, [h('h1', { text: content.home.title })]),
        h('div', { class: 'shell-tools' }, [sound.el]),
      ]),
      h('div', { class: 'home-stage' }, [view.el]),
      snowCanvas,
    ]),
  );

  const doorEls = new Map<number, { g: SVGGElement; count?: SVGTextElement; state: string }>();

  function drawDoors() {
    view.overlay.replaceChildren();
    doorEls.clear();
    const latest = latestUnlocked();
    for (const d of house.doors) {
      const unlocked = isUnlocked(d.day);
      const opened = isOpened(d.day);
      const state = !unlocked ? 'locked' : opened ? 'opened' : 'ready';
      const title = (content.days as Record<string, { title: string }>)[String(d.day)].title;
      const g = svg('g', { class: `door ${state}${d.day === latest && !opened ? ' tonight' : ''}`, tabindex: 0, role: 'button' }, view.overlay);
      g.setAttribute(
        'aria-label',
        unlocked ? `Day ${d.day}: ${title}${opened ? ' (opened)' : ''}` : `Day ${d.day}, locked. Opens ${unlockTime(d.day).toDateString()}`,
      );
      const cx = d.x + d.w / 2;
      // A door can set where its badge sits (the front door keeps its wreath clear).
      const cy = (d as { badgeY?: number }).badgeY ?? d.y + d.h / 2;
      svg('rect', { class: 'door-hit', x: d.x - 8, y: d.y - 8, width: d.w + 16, height: d.h + 16, rx: 14 }, g);
      let count: SVGTextElement | undefined;
      // Everything that lifts on hover and dips when pressed.
      const face = svg('g', { class: 'door-face' }, g);
      if (state === 'locked') {
        // Frosted over, with a padlock, the number and a countdown.
        svg('rect', { class: 'frost', x: d.x, y: d.y, width: d.w, height: d.h, fill: 'url(#pxfrost)' }, g);
        g.insertBefore(g.lastChild!, face); // frost stays put under the face
        pixels(LOCK, 5, cx - 17, cy - 58, 'door-lock', face);
        svg('text', { class: 'door-num locked-num', x: cx, y: cy + 4 }, face).textContent = String(d.day);
        count = svg('text', { class: 'door-count', x: cx, y: cy + 44 }, face);
        count.textContent = countdownText(d.day);
      } else if (state === 'ready') {
        // Ready to open: a glowing frame and a red badge; tonight's also gets
        // the red caret bobbing above it.
        svg('rect', { class: 'ready-ring', x: d.x - 5, y: d.y - 5, width: d.w + 10, height: d.h + 10 }, g);
        g.insertBefore(g.lastChild!, face);
        svg('rect', { class: 'badge-shadow', x: cx - 40, y: cy - 38, width: 80, height: 80 }, face);
        svg('rect', { class: 'num-badge', x: cx - 40, y: cy - 46, width: 80, height: 80 }, face);
        svg('text', { class: 'door-num ready-num', x: cx, y: cy - 4 }, face).textContent = String(d.day);
        svg('text', { class: 'door-hint', x: cx, y: Math.max(d.y + d.h - 10, cy + 54) }, face).textContent = 'Open me!';
        if (d.day === latest) {
          const caret = svg('g', { class: 'door-caret', transform: `translate(${cx - 35} ${d.y - 58})` }, g);
          pixels(CARET, 10, 0, 0, 'door-caret-px', svg('g', { class: 'door-caret-bob' }, caret));
        }
      } else {
        // Opened: a gold badge with the number and a green tick in its corner.
        svg('rect', { class: 'badge-shadow', x: cx - 26, y: cy - 20, width: 52, height: 52 }, face);
        svg('rect', { class: 'opened-badge', x: cx - 26, y: cy - 26, width: 52, height: 52 }, face);
        svg('text', { class: 'opened-num', x: cx, y: cy + 1 }, face).textContent = String(d.day);
        svg('rect', { class: 'tick-badge', x: cx + 12, y: cy - 40, width: 28, height: 28 }, face);
        pixels(TICK, 3, cx + 14.5, cy - 36, 'tick', face);
      }
      svg('rect', { class: 'focus-ring', x: d.x - 10, y: d.y - 10, width: d.w + 20, height: d.h + 20 }, g);

      const activate = () => {
        if (isUnlocked(d.day)) {
          sfx.pop();
          location.hash = `#/day/${d.day}`;
        } else {
          sfx.bump();
          g.classList.remove('wiggle');
          void g.getBoundingClientRect();
          g.classList.add('wiggle');
          const n = sleepsUntil(d.day);
          toast(n > 1 ? `Day ${d.day} opens in ${n} sleeps!` : `Day ${d.day} opens tomorrow!`);
        }
      };
      g.addEventListener('click', activate);
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activate();
        }
      });
      doorEls.set(d.day, { g, count, state });
    }
  }

  drawDoors();
  const stopSnow = startSnow(snowCanvas, load<string[]>(KEYS.flakes, []));

  // Tick the countdowns; redraw when a door unlocks at midnight.
  const timer = setInterval(() => {
    for (const [day, el] of doorEls) {
      if (el.state === 'locked' && isUnlocked(day)) {
        drawDoors();
        return;
      }
      if (el.count) el.count.textContent = countdownText(day);
    }
  }, 1000);

  return () => {
    clearInterval(timer);
    stopSnow();
    view.destroy();
    sound.destroy();
  };
}
