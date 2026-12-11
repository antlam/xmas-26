import house from '../data/house.json';
import { assetUrl } from './assets';
import { svg } from './dom';

export const [HOUSE_W, HOUSE_H] = house.viewBox;

export interface HouseView {
  svg: SVGSVGElement;
  rooms: SVGGElement;
  lights: SVGGElement;
  overlay: SVGGElement;
}

/** The house art with layers on top: room glows, exterior lights, then an overlay (doors, dots). */
export function createHouseView(className = ''): HouseView {
  const root = svg('svg', {
    viewBox: `0 0 ${HOUSE_W} ${HOUSE_H}`,
    preserveAspectRatio: 'xMidYMax meet',
    class: `house-view ${className}`.trim(),
  });
  const defs = svg('defs', {}, root);
  defs.innerHTML = `
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="5" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="14"/></filter>
    <radialGradient id="roomLight" cx="50%" cy="60%" r="70%">
      <stop offset="0" stop-color="#fff6dc"/><stop offset="0.6" stop-color="#f5d27a"/><stop offset="1" stop-color="#e8a04c"/>
    </radialGradient>
    <pattern id="frost" width="60" height="60" patternUnits="userSpaceOnUse">
      <rect width="60" height="60" fill="#f6eedd" fill-opacity="0.8"/>
      <g stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" opacity="0.95">
        <path d="M15 8v16M7 16h16M9.5 10.5l11 11M20.5 10.5l-11 11"/>
        <path d="M44 34v14M37 41h14M39 36l10 10M49 36l-10 10"/>
        <path d="M48 6l4 4M8 44l3 3M30 28l2 2"/>
      </g>
    </pattern>`;
  const url = assetUrl('house');
  if (url) svg('image', { href: url, x: 0, y: 0, width: HOUSE_W, height: HOUSE_H }, root);
  const rooms = svg('g', { class: 'rooms' }, root);
  const lights = svg('g', { class: 'lights', filter: 'url(#glow)' }, root);
  const overlay = svg('g', { class: 'overlay' }, root);
  return { svg: root, rooms, lights, overlay };
}

/** Warm glow in the windows of lit rooms (Day 10). */
export function renderRooms(g: SVGGElement, lit: string[]) {
  g.replaceChildren();
  for (const room of house.rooms) {
    if (!lit.includes(room.id)) continue;
    for (const [x, y, w, hh] of room.windows) {
      svg('rect', { x: x - 20, y: y - 20, width: w + 40, height: hh + 40, rx: 30, fill: '#f5d27a', opacity: 0.45, filter: 'url(#soft)' }, g);
      svg('rect', { x: x + 5, y: y + 5, width: w - 10, height: hh - 10, rx: 4, fill: 'url(#roomLight)', class: 'room-pane' }, g);
    }
  }
}

/**
 * Paints the house with its Day 1 lights and Day 10 room glows into a canvas
 * (w px wide). Used by Day 11's ending. Returns null if the art can't load.
 */
export async function houseSnapshot(w: number, lit: string[], drawLights: (g: SVGGElement) => void): Promise<HTMLCanvasElement | null> {
  try {
    const url = assetUrl('house');
    if (!url) return null;
    const blob = await (await fetch(url)).blob();
    const dataUrl = await new Promise<string>((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result));
      r.onerror = () => rej(r.error);
      r.readAsDataURL(blob);
    });
    const view = createHouseView();
    view.svg.querySelector('image')?.setAttribute('href', dataUrl);
    view.svg.setAttribute('width', String(HOUSE_W));
    view.svg.setAttribute('height', String(HOUSE_H));
    svg('style', {}, view.svg).textContent = '.bulb-glow{opacity:.35}.room-pane{mix-blend-mode:screen}';
    renderRooms(view.rooms, lit);
    drawLights(view.lights);
    const src = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(view.svg)], { type: 'image/svg+xml' }));
    const img = new Image();
    img.src = src;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = w;
    c.height = Math.round((w * HOUSE_H) / HOUSE_W);
    const g = c.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(src);
    return c;
  } catch {
    return null;
  }
}
