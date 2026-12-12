// Day 11: Light Up the House, on Christmas Eve. Two steps on the same house:
// first hang the lights (click the glowing dots, then flip the switch), then
// switch on each room's light to see a family moment.
import house from '../../data/house.json';
import type { DayContext } from '../types';
import { createPixelHouse } from '../../lib/pixelHouse';
import { emptyLights, type LightsState } from '../../lib/lights';
import { h, pick, svg } from '../../lib/dom';
import { sfx } from '../../lib/sound';
import { KEYS, load, save } from '../../lib/storage';
import { toast } from '../../lib/ui';
import '../day01/day01.css'; // the light dots, cheers and the big switch
import './day10.css';
import { withIcon } from '../../lib/icons';

const CHEERS = ['Sparkly!', 'Ooh!', 'So bright!', 'Twinkle!', 'Pretty!', 'Yay!'];

let cleanup: (() => void) | null = null;

export function mount(container: HTMLElement, ctx: DayContext) {
  const moments = ctx.content.roomMoments as Record<string, string>;
  let lit = load<string[]>(KEYS.rooms, []).filter((id) => house.rooms.some((r) => r.id === id));
  let shown: string | null = lit.at(-1) ?? null;
  let lights = load<LightsState>(KEYS.lights, emptyLights());
  if (!lights.strands.length) lights.strands = [[]];
  // Start on the rooms if the lights are already up and on.
  let step: 'lights' | 'rooms' = lights.on ? 'rooms' : 'lights';

  const view = createPixelHouse('day10-house');

  // Step 1: the dots to hang lights on.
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

  // Step 2: the rooms.
  const roomEls = house.rooms.map((room) => {
    const [x, y, w, hh] = room.hit;
    const g = svg('g', { class: 'room', tabindex: 0, role: 'button', 'aria-label': `Turn on the ${room.label} light` }, view.overlay);
    svg('rect', { class: 'room-hit', x, y, width: w, height: hh }, g);
    const go = () => toggle(room.id);
    g.addEventListener('click', go);
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        go();
      }
    });
    return { id: room.id, g };
  });
  const cheers = svg('g', { class: 'cheers' }, view.overlay);

  // Step 1 panel: the switch and strand tools.
  const lightsTitle = h('h3', { text: 'Hang the lights!' });
  const lightsHint = h('p', { class: 'day10-hint', text: 'Click the glowing dots to string lights around the house, then flip the switch.' });
  const sw = h('button', { class: 'light-switch', type: 'button', role: 'switch', 'aria-label': 'Light switch' }, [
    h('span', { class: 'plate' }, [h('span', { class: 'toggle' })]),
    h('span', { class: 'switch-label' }),
  ]);
  const undo = h('button', { class: 'btn', type: 'button' }, withIcon('undo', 'Undo'));
  const fresh = h('button', { class: 'btn', type: 'button' }, withIcon('plus', 'New string'));
  const clear = h('button', { class: 'btn', type: 'button' }, withIcon('broom', 'Start over'));
  const lightsPanel = h('div', { class: 'day10-step' }, [lightsTitle, lightsHint, sw, h('div', { class: 'tool-row' }, [undo, fresh]), clear]);

  // Step 2 panel: the family moments.
  const count = h('h3');
  const cardLabel = h('div', { class: 'moment-label' });
  const cardText = h('p', { class: 'moment-text' });
  const card = h('div', { class: 'moment-card' }, [cardLabel, cardText]);
  const chips = h('div', { class: 'moment-chips' });
  const backToLights = h('button', { class: 'btn', type: 'button' }, withIcon('sparkle', 'Change the lights'));
  const lightsOut = h('button', { class: 'btn', type: 'button' }, withIcon('moon', 'Rooms off'));
  const roomsPanel = h('div', { class: 'day10-step' }, [count, card, chips, h('div', { class: 'day10-bottom' }, [backToLights, lightsOut])]);

  const root = h('div', { class: 'day10' }, [h('div', { class: 'day10-sky' }, [view.el]), h('div', { class: 'tool-panel day10-panel' }, [lightsPanel, roomsPanel])]);
  container.replaceChildren(root);

  const current = () => lights.strands[lights.strands.length - 1];
  const bulbCount = () => lights.strands.reduce((n, s) => n + s.length, 0);

  function paint() {
    root.dataset.step = step;
    lightsPanel.hidden = step !== 'lights';
    roomsPanel.hidden = step !== 'rooms';

    // Lights
    view.setLights({ strands: lights.strands, on: lights.on });
    const end = current().at(-1);
    for (const [id, g] of pointEls) g.classList.toggle('end', id === end);
    view.svg.classList.toggle('lit', lights.on);
    sw.setAttribute('aria-checked', String(lights.on));
    sw.querySelector('.switch-label')!.textContent = lights.on ? 'Lights ON' : 'Lights OFF';
    undo.disabled = bulbCount() === 0;
    fresh.disabled = current().length === 0;
    clear.disabled = bulbCount() === 0;
    save(KEYS.lights, { strands: lights.strands.filter((s) => s.length), on: lights.on });

    // Rooms
    view.setRooms([...lit]);
    roomEls.forEach(({ id, g }) => {
      const on = lit.includes(id);
      g.classList.toggle('lit', on);
      const room = house.rooms.find((r) => r.id === id)!;
      g.setAttribute('aria-label', on ? `${room.label}: ${moments[id] ?? ''}` : `Turn on the ${room.label} light`);
    });
    count.textContent = `${lit.length} of ${house.rooms.length} rooms lit`;
    if (shown) {
      const room = house.rooms.find((r) => r.id === shown)!;
      cardLabel.textContent = room.label;
      cardText.textContent = moments[shown] ?? '';
      card.classList.remove('empty');
    } else {
      cardLabel.textContent = '';
      cardText.textContent = 'The house is twinkling! Now click a dark window to switch on the light inside.';
      card.classList.add('empty');
    }
    chips.replaceChildren(
      ...lit.map((id) => {
        const room = house.rooms.find((r) => r.id === id)!;
        const b = h('button', { class: 'btn chip', type: 'button', text: room.label, 'aria-pressed': String(id === shown) });
        b.addEventListener('click', () => ((shown = id), sfx.click(), paint()));
        return b;
      }),
    );
    lightsOut.disabled = lit.length === 0;
  }

  /** Done once the lights are on and every room is lit. */
  function checkDone() {
    if (lights.on && lit.length === house.rooms.length) ctx.complete();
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
    if (!current().length && lights.strands.length > 1) lights.strands.pop();
    current().pop();
    sfx.click();
    paint();
  });
  fresh.addEventListener('click', () => {
    if (current().length) lights.strands.push([]);
    sfx.click();
    paint();
  });
  clear.addEventListener('click', () => {
    lights = { strands: [[]], on: false };
    sfx.click();
    paint();
  });
  sw.addEventListener('click', () => {
    if (!lights.on && bulbCount() === 0) {
      sfx.bump();
      toast('Click the glowing dots to hang lights first!');
      return;
    }
    lights.on = !lights.on;
    if (lights.on) {
      sfx.win();
      toast('Ta-da! Our house is twinkling! ✨');
      // On to the rooms, after a moment to enjoy the lights.
      setTimeout(() => {
        if (!lights.on) return;
        step = 'rooms';
        paint();
      }, 1200);
      checkDone();
    } else sfx.click();
    paint();
  });

  function toggle(id: string) {
    const first = !lit.includes(id);
    if (first) {
      lit.push(id);
      save(KEYS.rooms, lit);
      sfx.plink(lit.length);
    } else sfx.click();
    shown = id;
    paint();
    card.classList.remove('pop');
    void card.offsetWidth;
    card.classList.add('pop');
    if (first && lit.length === house.rooms.length) {
      setTimeout(() => sfx.win(), 300);
      checkDone();
    }
  }

  backToLights.addEventListener('click', () => {
    step = 'lights';
    sfx.click();
    paint();
  });
  lightsOut.addEventListener('click', () => {
    lit = [];
    shown = null;
    save(KEYS.rooms, lit);
    sfx.click();
    paint();
  });

  paint();
  cleanup = () => (view.destroy(), container.replaceChildren());
}

export function unmount() {
  cleanup?.();
  cleanup = null;
}
