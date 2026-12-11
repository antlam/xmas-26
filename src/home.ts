import content from './data/content.json';
import house from './data/house.json';
import { DAY_COUNT, isUnlocked, latestUnlocked, msUntil, sleepsUntil, unlockTime } from './config';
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

function headline(): string {
  const latest = latestUnlocked();
  if (latest === 0) {
    const n = sleepsUntil(1);
    return content.home.beforeStart.replace('{sleeps}', n === 1 ? '1 sleep' : `${n} sleeps`);
  }
  if (latest >= DAY_COUNT && isOpened(DAY_COUNT)) return content.home.christmas;
  if (!isOpened(latest)) return content.home.ready.replace('{day}', String(latest));
  return content.home.allOpened;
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
  const message = h('p', { class: 'home-message', text: headline() });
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
        h('div', {}, [h('h1', { text: content.home.title }), message]),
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
      const cy = d.y + d.h / 2;
      svg('rect', { class: 'door-hit', x: d.x - 8, y: d.y - 8, width: d.w + 16, height: d.h + 16, rx: 14 }, g);
      let count: SVGTextElement | undefined;
      if (state === 'locked') {
        svg('rect', { class: 'frost', x: d.x, y: d.y, width: d.w, height: d.h, fill: 'url(#pxfrost)' }, g);
        svg('text', { class: 'door-num locked-num', x: cx, y: cy - 4 }, g).textContent = String(d.day);
        count = svg('text', { class: 'door-count', x: cx, y: cy + 40 }, g);
        count.textContent = countdownText(d.day);
      } else if (state === 'ready') {
        svg('rect', { class: 'ready-ring', x: d.x - 5, y: d.y - 5, width: d.w + 10, height: d.h + 10 }, g);
        svg('rect', { class: 'num-badge', x: cx - 40, y: cy - 46, width: 80, height: 80 }, g);
        svg('text', { class: 'door-num ready-num', x: cx, y: cy - 4 }, g).textContent = String(d.day);
        svg('text', { class: 'door-hint', x: cx, y: d.y + d.h - 10 }, g).textContent = 'Open me!';
      } else {
        svg('rect', { class: 'opened-badge', x: cx - 24, y: d.y - 18, width: 48, height: 48 }, g);
        svg('text', { class: 'opened-num', x: cx, y: d.y + 7 }, g).textContent = String(d.day);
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
        message.textContent = headline();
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
