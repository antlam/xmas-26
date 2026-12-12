// Day 11: a memory scrapbook of the old house. Three groups of polaroids are
// taped onto a page, each with its caption written underneath. Clicking a
// polaroid brings it up close on a photo card, with arrows to go through its
// group. Looking through every group finishes the day.
import house from '../../data/house.json';
import type { DayContext } from '../types';
import { fitBox, h } from '../../lib/dom';
import { sfx } from '../../lib/sound';
import { KEYS, load, save } from '../../lib/storage';
import './day10.css';
import { icon } from '../../lib/icons';

// Photos live in photos/<group id>/, shown in file-name order. Prepare them
// with scripts/prep-photo.swift first (it removes the location; see README).
const PHOTO_URLS = import.meta.glob('./photos/*/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

type Photo = { file: string; url: string };
type Group = { id: string; label: string; photos: Photo[] };

/** The groups, in the order of house.json's rooms (only those with photos). */
function buildGroups(): Group[] {
  return house.rooms
    .map((room) => ({
      id: room.id,
      label: room.label,
      photos: Object.keys(PHOTO_URLS)
        .filter((p) => p.startsWith(`./photos/${room.id}/`))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
        .map((p) => ({ file: p.split('/').pop()!, url: PHOTO_URLS[p] })),
    }))
    .filter((g) => g.photos.length);
}

// Where each polaroid sits in its column (x, y, tilt), for groups of up to 4.
const SPOTS: Record<number, [number, number, number][]> = {
  1: [[95, 30, -3]],
  2: [[10, 10, -4], [180, 60, 3]],
  3: [[10, 0, -4], [180, 30, 4], [95, 230, -2]],
  4: [[10, 0, -4], [180, 25, 3], [20, 230, 2], [185, 245, -3]],
};

let cleanup: (() => void) | null = null;

export function mount(container: HTMLElement, ctx: DayContext) {
  const captions = ctx.content.roomMoments as Record<string, string>;
  // Optional caption for one photo, keyed "<group id>/<file name>".
  const notes = ((ctx.content as Record<string, unknown>).photoNotes ?? {}) as Record<string, string>;
  const groups = buildGroups();
  // Groups looked through so far (saved under the old "rooms lit" key).
  const seen = new Set(load<string[]>(KEYS.rooms, []).filter((id) => groups.some((g) => g.id === id)));

  const fit = fitBox(container, 1200, 660);
  const page = h('div', { class: 'scrapbook' });
  fit.box.append(page);

  const stars = new Map<string, HTMLElement>();
  groups.forEach((g, gi) => {
    const star = h('span', { class: 'group-star', 'aria-label': 'Looked through' }, [icon('star')]);
    stars.set(g.id, star);
    const spots = SPOTS[Math.min(g.photos.length, 4)];
    const pile = h('div', { class: 'pile' });
    g.photos.slice(0, 4).forEach((p, i) => {
      const [x, y, tilt] = spots[i];
      const img = h('img', { src: p.url, alt: '', loading: 'lazy' });
      const card = h('button', { class: 'polaroid', type: 'button', 'aria-label': `${g.label}, photo ${i + 1} of ${g.photos.length}` }, [h('span', { class: 'tape' }), img]);
      card.style.left = `${x}px`;
      card.style.top = `${y}px`;
      card.style.setProperty('--tilt', `${tilt + (gi % 2 ? 1 : 0)}deg`);
      card.addEventListener('click', () => open(g, i));
      pile.append(card);
    });
    page.append(
      h('section', { class: 'group' }, [
        h('h3', { class: 'group-title' }, [h('span', { text: g.label }), star]),
        pile,
        h('p', { class: 'group-caption', text: captions[g.id] ?? '' }),
      ]),
    );
  });

  // The close-up: a cream photo card with the caption written underneath and
  // arrows on either side.
  const photo = h('img', { class: 'close-photo', alt: '' });
  const cTitle = h('div', { class: 'close-title' });
  const cCount = h('div', { class: 'close-count' });
  const cNote = h('p', { class: 'close-note' });
  const prev = h('button', { class: 'close-arrow prev', type: 'button', 'aria-label': 'Previous photo' }, [icon('left')]);
  const next = h('button', { class: 'close-arrow next', type: 'button', 'aria-label': 'Next photo' }, [icon('right')]);
  const shut = h('button', { class: 'close-shut', type: 'button', 'aria-label': 'Close' }, [icon('close')]);
  const closeCard = h('div', { class: 'close-card' }, [
    h('div', { class: 'close-top' }, [cTitle, cCount]),
    h('div', { class: 'close-frame' }, [photo]),
    cNote,
    shut,
  ]);
  const closeUp = h('div', { class: 'close-up', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Photo close-up' }, [prev, closeCard, next]);
  closeUp.hidden = true;
  page.append(closeUp);

  let group: Group = groups[0];
  let at = 0;

  function paintStars() {
    for (const [id, star] of stars) star.classList.toggle('on', seen.has(id));
  }

  function open(g: Group, i: number) {
    group = g;
    closeUp.hidden = false;
    sfx.click();
    show(i);
    shut.focus();
  }

  function show(i: number) {
    at = Math.max(0, Math.min(group.photos.length - 1, i));
    const p = group.photos[at];
    photo.src = p.url;
    photo.alt = `${group.label}, before the renos`;
    cTitle.textContent = group.label;
    cCount.textContent = `${at + 1} / ${group.photos.length}`;
    cNote.textContent = notes[`${group.id}/${p.file}`] ?? captions[group.id] ?? '';
    // Arrows at the ends fade out but keep their space, so the card stays put.
    setArrow(prev, at > 0);
    setArrow(next, at < group.photos.length - 1);
    // Reaching the last photo of a group counts as looking through it.
    if (at === group.photos.length - 1 && !seen.has(group.id)) {
      seen.add(group.id);
      save(KEYS.rooms, [...seen]);
      paintStars();
      sfx.plink(seen.size);
      if (seen.size === groups.length) {
        setTimeout(() => sfx.win(), 300);
        ctx.complete();
      }
    }
  }

  function setArrow(b: HTMLButtonElement, on: boolean) {
    b.classList.toggle('gone', !on);
    b.disabled = !on;
    b.tabIndex = on ? 0 : -1;
  }

  function close() {
    closeUp.hidden = true;
  }

  prev.addEventListener('click', () => (sfx.click(), show(at - 1)));
  next.addEventListener('click', () => (sfx.click(), show(at + 1)));
  shut.addEventListener('click', close);
  closeUp.addEventListener('click', (e) => {
    if (e.target === closeUp) close();
  });
  const onKey = (e: KeyboardEvent) => {
    if (closeUp.hidden) return;
    if (e.key === 'ArrowLeft' && at > 0) show(at - 1);
    else if (e.key === 'ArrowRight' && at < group.photos.length - 1) show(at + 1);
    else if (e.key === 'Escape') close();
  };
  window.addEventListener('keydown', onKey);

  paintStars();
  cleanup = () => (window.removeEventListener('keydown', onKey), fit.destroy(), container.replaceChildren());
}

export function unmount() {
  cleanup?.();
  cleanup = null;
}
