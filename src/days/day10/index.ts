// Day 11: Light Up the House. Click a spot on the house (a window or the front
// door) to switch its light on and see a family moment. A red caret, like the
// one on Day 1, bobs above each spot still to light. Spots with
// before-the-renos photos open them full screen, with arrows to go through
// every spot's photos.
import house from '../../data/house.json';
import type { DayContext } from '../types';
import { createPixelHouse } from '../../lib/pixelHouse';
import { h, svg } from '../../lib/dom';
import { sfx } from '../../lib/sound';
import { KEYS, load, save } from '../../lib/storage';
import './day10.css';
import { icon, withIcon } from '../../lib/icons';

// Photos live in photos/<spot id>/, shown in file-name order. Prepare them
// with scripts/prep-photo.swift first (it removes the location; see README).
const PHOTO_URLS = import.meta.glob('./photos/*/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

type Slide = { spot: string; label: string; file: string; url: string };

function buildSlides(): Slide[] {
  const slides: Slide[] = [];
  for (const room of house.rooms) {
    const files = Object.keys(PHOTO_URLS)
      .filter((p) => p.startsWith(`./photos/${room.id}/`))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    for (const p of files) slides.push({ spot: room.id, label: room.label, file: p.split('/').pop()!, url: PHOTO_URLS[p] });
  }
  return slides;
}

// Day 1's caret shape, in house units (one cell = 10).
const CARET = ['#######', '.#####.', '..###..', '...#...'];
const CELL = 10;

let cleanup: (() => void) | null = null;

export function mount(container: HTMLElement, ctx: DayContext) {
  const moments = ctx.content.roomMoments as Record<string, string>;
  // A message for each photo, keyed "<spot id>/<file name>"; falls back to the spot's moment.
  const notes = ((ctx.content as Record<string, unknown>).photoNotes ?? {}) as Record<string, string>;
  const slides = buildSlides();
  let lit = load<string[]>(KEYS.rooms, []).filter((id) => house.rooms.some((r) => r.id === id));
  let shown: string | null = lit.at(-1) ?? null;

  const view = createPixelHouse('day10-house');

  const roomEls = house.rooms.map((room) => {
    const [x, y, w, hh] = room.hit;
    const g = svg('g', { class: 'room', tabindex: 0, role: 'button', 'aria-label': `Turn on the ${room.label} light` }, view.overlay);
    svg('rect', { class: 'room-hit', x, y, width: w, height: hh }, g);
    // The caret, centred above the spot.
    const at = svg('g', { transform: `translate(${Math.round(x + w / 2 - (CARET[0].length * CELL) / 2)} ${y - CARET.length * CELL - 2})` }, g);
    const caret = svg('g', { class: 'room-caret' }, at);
    let d = '';
    CARET.forEach((row, cy) => {
      for (let cx = 0; cx < row.length; cx++) if (row[cx] === '#') d += `M${cx * CELL} ${cy * CELL}h${CELL}v${CELL}h-${CELL}z`;
    });
    svg('path', { d, fill: '#d23a32', 'shape-rendering': 'crispEdges' }, caret);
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
  const lightsOut = h('button', { class: 'btn', type: 'button' }, withIcon('moon', 'Lights out'));

  // The photo viewer: full screen, photo in the middle, message under it,
  // arrows on the left and right edges.
  const photo = h('img', { class: 'viewer-photo', alt: '' });
  const vLabel = h('div', { class: 'viewer-label' });
  const vCount = h('div', { class: 'viewer-count' });
  const vNote = h('p', { class: 'viewer-note' });
  const prev = h('button', { class: 'viewer-arrow prev', type: 'button', 'aria-label': 'Previous photo' }, [icon('left')]);
  const next = h('button', { class: 'viewer-arrow next', type: 'button', 'aria-label': 'Next photo' }, [icon('right')]);
  const close = h('button', { class: 'btn viewer-close', type: 'button', 'aria-label': 'Close photos' }, [icon('close')]);
  const viewer = h('div', { class: 'photo-viewer', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Photos from before the renos' }, [
    h('div', { class: 'viewer-top' }, [vLabel, vCount, close]),
    h('div', { class: 'viewer-frame' }, [photo]),
    vNote,
    prev,
    next,
  ]);
  viewer.hidden = true;
  let at = 0;

  container.replaceChildren(
    h('div', { class: 'day10' }, [
      h('div', { class: 'day10-sky' }, [view.el]),
      h('div', { class: 'tool-panel day10-panel' }, [count, card, chips, lightsOut]),
    ]),
    viewer,
  );

  function paint() {
    view.setRooms([...lit]);
    roomEls.forEach(({ id, g }) => {
      const on = lit.includes(id);
      g.classList.toggle('lit', on);
      const room = house.rooms.find((r) => r.id === id)!;
      g.setAttribute('aria-label', on ? `${room.label}: ${moments[id] ?? ''}` : `Turn on the ${room.label} light`);
    });
    count.textContent = `${lit.length} of ${house.rooms.length} lights on`;
    if (shown) {
      const room = house.rooms.find((r) => r.id === shown)!;
      cardLabel.textContent = room.label;
      cardText.textContent = moments[shown] ?? '';
      card.classList.remove('empty');
    } else {
      cardLabel.textContent = '';
      cardText.textContent = 'Click a dark window or the door to switch on the light!';
      card.classList.add('empty');
    }
    chips.replaceChildren(
      ...lit.map((id) => {
        const room = house.rooms.find((r) => r.id === id)!;
        const b = h('button', { class: 'btn chip', type: 'button', text: room.label, 'aria-pressed': String(id === shown) });
        b.addEventListener('click', () => {
          shown = id;
          sfx.click();
          paint();
          openPhotos(id);
        });
        return b;
      }),
    );
    lightsOut.disabled = lit.length === 0;
  }

  /** Lights a spot (once), finishing the day when they're all on. */
  function light(id: string) {
    if (lit.includes(id)) return false;
    lit.push(id);
    save(KEYS.rooms, lit);
    sfx.plink(lit.length);
    if (lit.length === house.rooms.length) {
      setTimeout(() => sfx.win(), 300);
      ctx.complete();
    }
    return true;
  }

  function toggle(id: string) {
    if (!light(id)) sfx.click();
    shown = id;
    paint();
    card.classList.remove('pop');
    void card.offsetWidth;
    card.classList.add('pop');
    openPhotos(id);
  }

  function openPhotos(id: string) {
    const first = slides.findIndex((s) => s.spot === id);
    if (first < 0) return;
    viewer.hidden = false;
    show(first);
    close.focus();
  }

  function show(i: number) {
    at = Math.max(0, Math.min(slides.length - 1, i));
    const s = slides[at];
    photo.src = s.url;
    photo.alt = `${s.label} before the renos`;
    vLabel.textContent = s.label;
    vCount.textContent = `${at + 1} / ${slides.length}`;
    vNote.textContent = notes[`${s.spot}/${s.file}`] ?? moments[s.spot] ?? '';
    prev.hidden = at === 0;
    next.hidden = at === slides.length - 1;
    // Reaching a spot's photos switches its light on too.
    if (light(s.spot)) {
      shown = s.spot;
      paint();
    }
  }

  function closeViewer() {
    viewer.hidden = true;
  }

  prev.addEventListener('click', () => (sfx.click(), show(at - 1)));
  next.addEventListener('click', () => (sfx.click(), show(at + 1)));
  close.addEventListener('click', closeViewer);
  viewer.addEventListener('click', (e) => {
    if (e.target === viewer) closeViewer();
  });
  const onKey = (e: KeyboardEvent) => {
    if (viewer.hidden) return;
    if (e.key === 'ArrowLeft' && at > 0) show(at - 1);
    else if (e.key === 'ArrowRight' && at < slides.length - 1) show(at + 1);
    else if (e.key === 'Escape') closeViewer();
  };
  window.addEventListener('keydown', onKey);

  lightsOut.addEventListener('click', () => {
    lit = [];
    shown = null;
    save(KEYS.rooms, lit);
    sfx.click();
    paint();
  });

  paint();
  cleanup = () => (window.removeEventListener('keydown', onKey), view.destroy(), container.replaceChildren());
}

export function unmount() {
  cleanup?.();
  cleanup = null;
}
