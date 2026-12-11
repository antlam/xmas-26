import house from '../../data/house.json';
import type { DayContext } from '../types';
import { createPixelHouse } from '../../lib/pixelHouse';
import { emptyLights, type LightsState } from '../../lib/lights';
import { h, svg, pick } from '../../lib/dom';
import { sfx } from '../../lib/sound';
import { load, save, KEYS } from '../../lib/storage';
import { toast } from '../../lib/ui';
import './day01.css';
import { withIcon } from '../../lib/icons';

const CHEERS = ['Sparkly!', 'Ooh!', 'So bright!', 'Twinkle!', 'Pretty!', 'Yay!'];

let cleanup: (() => void) | null = null;

export function mount(container: HTMLElement, ctx: DayContext) {
  let state = load<LightsState>(KEYS.lights, emptyLights());
  if (!state.strands.length) state.strands = [[]];

  const view = createPixelHouse('day01-house');
  view.setRooms(load<string[]>(KEYS.rooms, []));
  const cheers = svg('g', { class: 'cheers' });

  const pointEls = new Map<string, SVGGElement>();
  for (const p of house.lightPoints) {
    const g = svg('g', { class: 'snap', tabindex: 0, role: 'button', 'aria-label': `Hang a light here (${p.id})`, transform: `translate(${p.x} ${p.y})` }, view.overlay);
    svg('rect', { class: 'snap-hit', x: -35, y: -35, width: 70, height: 70 }, g);
    svg('rect', { class: 'snap-dot', x: -15, y: -15, width: 30, height: 30 }, g);
    svg('rect', { class: 'snap-core', x: -5, y: -5, width: 10, height: 10 }, g);
    g.addEventListener('click', () => addPoint(p.id));
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        addPoint(p.id);
      }
    });
    pointEls.set(p.id, g);
  }
  view.overlay.appendChild(cheers);

  // Controls
  const sw = h('button', { class: 'light-switch', type: 'button', role: 'switch', 'aria-label': 'Light switch' }, [
    h('span', { class: 'plate' }, [h('span', { class: 'toggle' })]),
    h('span', { class: 'switch-label' }),
  ]);
  const undo = h('button', { class: 'btn', type: 'button', }, withIcon('undo', 'Undo'));
  const fresh = h('button', { class: 'btn', type: 'button', }, withIcon('plus', 'New string'));
  const clear = h('button', { class: 'btn', type: 'button', }, withIcon('broom', 'Start over'));

  container.replaceChildren(
    h('div', { class: 'day01' }, [
      h('div', { class: 'day01-sky' }, [view.el]),
      h('div', { class: 'day01-controls' }, [sw, undo, fresh, clear]),
    ]),
  );

  const current = () => state.strands[state.strands.length - 1];
  const bulbCount = () => state.strands.reduce((n, s) => n + s.length, 0);

  function paint() {
    view.setLights({ strands: state.strands, on: state.on });
    const end = current().at(-1);
    for (const [id, g] of pointEls) g.classList.toggle('end', id === end);
    view.svg.classList.toggle('lit', state.on);
    sw.setAttribute('aria-checked', String(state.on));
    sw.querySelector('.switch-label')!.textContent = state.on ? 'Lights ON' : 'Lights OFF';
    undo.disabled = bulbCount() === 0;
    fresh.disabled = current().length === 0;
    clear.disabled = bulbCount() === 0;
    save(KEYS.lights, { strands: state.strands.filter((s) => s.length), on: state.on });
  }

  function cheer(x: number, y: number) {
    const t = svg('text', { class: 'cheer', x, y: y - 40 }, cheers);
    t.textContent = pick(CHEERS);
    setTimeout(() => t.remove(), 1200);
  }

  function addPoint(id: string) {
    const strand = current();
    if (strand.at(-1) === id) return;
    strand.push(id);
    sfx.plink(bulbCount());
    const p = house.lightPoints.find((q) => q.id === id)!;
    if (bulbCount() % 4 === 0) cheer(p.x, p.y);
    paint();
  }

  undo.addEventListener('click', () => {
    if (!current().length && state.strands.length > 1) state.strands.pop();
    current().pop();
    sfx.click();
    paint();
  });
  fresh.addEventListener('click', () => {
    if (current().length) state.strands.push([]);
    sfx.click();
    paint();
  });
  clear.addEventListener('click', () => {
    state = { strands: [[]], on: false };
    sfx.click();
    paint();
  });
  sw.addEventListener('click', () => {
    if (!state.on && bulbCount() === 0) {
      sfx.bump();
      toast('Click the glowing dots to hang lights first!');
      return;
    }
    state.on = !state.on;
    paint();
    if (state.on) {
      sfx.win();
      toast('Ta-da! Our house is twinkling! ✨');
      ctx.say('Ta-da! Our house is twinkling!');
      ctx.complete();
    } else {
      sfx.click();
    }
  });

  paint();
  cleanup = () => (view.destroy(), container.replaceChildren());
}

export function unmount() {
  cleanup?.();
  cleanup = null;
}
