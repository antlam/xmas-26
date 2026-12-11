import house from '../data/house.json';
import { svg } from './dom';

export interface LightsState {
  strands: string[][];
  on: boolean;
}

export const emptyLights = (): LightsState => ({ strands: [], on: false });

export const pointById = new Map(house.lightPoints.map((p) => [p.id, p]));

// Card palette: berry, butter, sage, blush, cream, ginger.
const COLORS = ['#e2513b', '#f5d27a', '#a8d394', '#f7c3b8', '#fff4dc', '#eaa45c'];
const SPACING = 38;

function bulb(g: SVGGElement, x: number, y: number, i: number, on: boolean) {
  const color = COLORS[i % COLORS.length];
  const b = svg('g', { class: 'bulb', transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` }, g);
  b.style.setProperty('--d', `${((i * 0.37) % 2.4).toFixed(2)}s`);
  if (on) svg('circle', { class: 'bulb-glow', r: 15, cy: 10, fill: color }, b);
  svg('rect', { x: -3.5, y: -2, width: 7, height: 6, rx: 1.5, fill: '#163020' }, b);
  svg('ellipse', { class: 'bulb-light', cx: 0, cy: 10, rx: 6, ry: 8.5, fill: on ? color : '#5e6b5a', stroke: on ? '#fff8' : '#0004', 'stroke-width': 1.5 }, b);
}

/** Draws the light strands (wire + bulbs) into an SVG group in house coordinates. */
export function renderLights(g: SVGGElement, state: LightsState) {
  g.replaceChildren();
  g.classList.toggle('on', state.on);
  const wires = svg('g', { class: 'wires' }, g);
  const bulbs = svg('g', { class: 'bulbs' }, g);
  let n = 0;
  for (const strand of state.strands) {
    const pts = strand.map((id) => pointById.get(id)).filter((p) => !!p);
    if (pts.length === 1) bulb(bulbs, pts[0].x, pts[0].y, n++, state.on);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      const sag = Math.min(38, dist * 0.12);
      const cx = (a.x + b.x) / 2;
      const cy = (a.y + b.y) / 2 + sag;
      svg('path', { d: `M${a.x} ${a.y} Q${cx} ${cy} ${b.x} ${b.y}`, fill: 'none', stroke: '#1f2a1f', 'stroke-width': 3.5, 'stroke-linecap': 'round' }, wires);
      const count = Math.max(2, Math.round(dist / SPACING));
      for (let k = 0; k < count; k++) {
        const t = (k + 0.5) / count;
        const x = (1 - t) ** 2 * a.x + 2 * (1 - t) * t * cx + t ** 2 * b.x;
        const y = (1 - t) ** 2 * a.y + 2 * (1 - t) * t * cy + t ** 2 * b.y;
        bulb(bulbs, x, y, n++, state.on);
      }
    }
  }
}
