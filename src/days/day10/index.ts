import house from '../../data/house.json';
import type { DayContext } from '../types';
import { createPixelHouse } from '../../lib/pixelHouse';
// import { emptyLights, type LightsState } from '../../lib/lights';
import { h, svg } from '../../lib/dom';
import { sfx } from '../../lib/sound';
import { KEYS, load, save } from '../../lib/storage';
import './day10.css';
import { withIcon } from '../../lib/icons';

let cleanup: (() => void) | null = null;

export function mount(container: HTMLElement, ctx: DayContext) {
  const moments = ctx.content.roomMoments as Record<string, string>;
  let lit = load<string[]>(KEYS.rooms, []).filter((id) => house.rooms.some((r) => r.id === id));
  let shown: string | null = lit.at(-1) ?? null;

  const view = createPixelHouse('day10-house');
  // Hung lights are hidden here for now (too thick at this pixel size).
  // view.setLights(load<LightsState>(KEYS.lights, emptyLights()));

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

  const count = h('h3');
  const cardLabel = h('div', { class: 'moment-label' });
  const cardText = h('p', { class: 'moment-text' });
  const card = h('div', { class: 'moment-card' }, [cardLabel, cardText]);
  const chips = h('div', { class: 'moment-chips' });
  const lightsOut = h('button', { class: 'btn', type: 'button', }, withIcon('moon', 'Lights out'));

  container.replaceChildren(
    h('div', { class: 'day10' }, [
      h('div', { class: 'day10-sky' }, [view.el]),
      h('div', { class: 'tool-panel day10-panel' }, [count, card, chips, lightsOut]),
    ]),
  );

  function paint() {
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
      cardText.textContent = 'Click a dark window to switch on the light!';
      card.classList.add('empty');
    }
    chips.replaceChildren(
      ...lit.map((id) => {
        const room = house.rooms.find((r) => r.id === id)!;
        const b = h('button', { class: 'btn chip', type: 'button', text: room.label, 'aria-pressed': String(id === shown) });
        b.addEventListener('click', () => ((shown = id), sfx.click(), paint(), ctx.say(moments[id] ?? '')));
        return b;
      }),
    );
    lightsOut.disabled = lit.length === 0;
  }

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
    ctx.say(moments[id] ?? '');
    if (first && lit.length === house.rooms.length) {
      setTimeout(() => sfx.win(), 300);
      ctx.complete();
    }
  }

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
