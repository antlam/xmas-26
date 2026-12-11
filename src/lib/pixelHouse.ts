import house from '../data/house.json';
import { reducedMotion } from '../config';
import { loadImage } from './assets';
import { svg } from './dom';
import { HOUSE_H, HOUSE_W } from './house';
import { pointById, type LightsState } from './lights';
import { despeckle, pixelCanvas, plotLine, sharpShrink } from './pixel';

export const HOUSE_PX = 10; // each art pixel is 10 house units: 160 x 100
const LW = HOUSE_W / HOUSE_PX;
const LH = HOUSE_H / HOUSE_PX;
const BULBS = ['#e2513b', '#f5d27a', '#a8d394', '#f7c3b8', '#fff4dc', '#eaa45c'];
const SPACING = 38;

export interface PixelHouse {
  el: HTMLDivElement;
  /** Transparent SVG on top, in house coordinates, for doors and click spots. */
  svg: SVGSVGElement;
  overlay: SVGGElement;
  setLights(state: LightsState): void;
  setRooms(lit: string[]): void;
  destroy(): void;
}

/** The house in pixel art: art, lit rooms and Day 1 lights, twinkling. */
export function createPixelHouse(className = ''): PixelHouse {
  const canvas = pixelCanvas(LW, LH, 'pixel-house-art');
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  const root = svg('svg', { viewBox: `0 0 ${HOUSE_W} ${HOUSE_H}`, preserveAspectRatio: 'xMidYMax meet', class: 'pixel-house-svg' });
  const defs = svg('defs', {}, root);
  // Frost for locked windows: little pixel snowflakes on white.
  defs.innerHTML = `
    <pattern id="pxfrost" width="40" height="40" patternUnits="userSpaceOnUse">
      <rect width="40" height="40" fill="#f6eedd"/>
      <g fill="#ffffff"><rect x="5" y="0" width="5" height="15"/><rect x="0" y="5" width="15" height="5"/>
      <rect x="25" y="20" width="5" height="15"/><rect x="20" y="25" width="15" height="5"/></g>
      <g fill="#bfe8ff"><rect x="30" y="5" width="5" height="5"/><rect x="10" y="30" width="5" height="5"/></g>
    </pattern>`;
  const overlay = svg('g', { class: 'overlay' }, root);
  const el = document.createElement('div');
  el.className = `pixel-house ${className}`.trim();
  el.append(canvas, root);

  let base: HTMLCanvasElement | null = null;
  let lights: LightsState = { strands: [], on: false };
  let rooms: string[] = [];
  let frame = 0;

  void loadImage('house').then((img) => {
    const b = document.createElement('canvas');
    b.width = LW;
    b.height = LH;
    const bg = b.getContext('2d', { willReadFrequently: true })!;
    if (img) {
      // Draw the art at full size first (SVG art has no pixels to average yet).
      const full = document.createElement('canvas');
      full.width = HOUSE_W;
      full.height = HOUSE_H;
      full.getContext('2d')!.drawImage(img, 0, 0, HOUSE_W, HOUSE_H);
      bg.drawImage(sharpShrink(full, HOUSE_W, HOUSE_H, LW, LH), 0, 0);
      despeckle(bg, LW, LH);
    }
    base = b;
    draw();
  });

  function draw() {
    g.clearRect(0, 0, LW, LH);
    if (base) g.drawImage(base, 0, 0);
    // Lit rooms: the dark glass turns warm yellow, the frames stay cream.
    for (const room of house.rooms) {
      if (!rooms.includes(room.id)) continue;
      // One soft glow around the whole window, even when it has several panes.
      const px = (n: number) => Math.round(n / HOUSE_PX);
      const x0 = Math.min(...room.windows.map(([x]) => px(x)));
      const y0 = Math.min(...room.windows.map(([, y]) => px(y)));
      const x1 = Math.max(...room.windows.map(([x, , w]) => px(x) + px(w)));
      const y1 = Math.max(...room.windows.map(([, y, , h]) => px(y) + px(h)));
      g.fillStyle = '#edc76a44';
      g.fillRect(x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4);
      for (const [x, y, w, h] of room.windows) {
        const [lx, ly, lw, lh] = [x, y, w, h].map(px);
        g.save();
        g.globalCompositeOperation = 'lighten';
        g.fillStyle = '#f5d27a';
        g.fillRect(lx + 1, ly + 1, lw - 2, lh - 2);
        g.fillStyle = '#fff4dc';
        g.fillRect(lx + 2, ly + 2, Math.round(lw / 2) - 3, Math.round(lh / 2) - 3);
        g.restore();
      }
    }
    drawLights();
  }

  function drawLights() {
    let n = 0;
    const bulb = (x: number, y: number) => {
      const i = n++;
      const c = BULBS[i % BULBS.length];
      const bx = Math.round(x);
      const by = Math.round(y) + 1;
      g.fillStyle = '#163020';
      g.fillRect(bx, by - 1, 1, 1);
      if (!lights.on) {
        g.fillStyle = '#5e6b5a';
        g.fillRect(bx - 1, by, 2, 3);
        return;
      }
      const bright = (i + frame) % 3 !== 0;
      if (bright) {
        g.fillStyle = c + '66';
        g.fillRect(bx - 2, by - 1, 4, 5);
      }
      g.fillStyle = bright ? c : c + 'aa';
      g.fillRect(bx - 1, by, 2, 3);
    };
    for (const strand of lights.strands) {
      const pts = strand.map((id) => pointById.get(id)).filter((p) => !!p);
      if (pts.length === 1) bulb(pts[0].x / HOUSE_PX, pts[0].y / HOUSE_PX);
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        const sag = Math.min(38, dist * 0.12);
        const cx = (a.x + b.x) / 2;
        const cy = (a.y + b.y) / 2 + sag;
        const at = (t: number) => [
          ((1 - t) ** 2 * a.x + 2 * (1 - t) * t * cx + t ** 2 * b.x) / HOUSE_PX,
          ((1 - t) ** 2 * a.y + 2 * (1 - t) * t * cy + t ** 2 * b.y) / HOUSE_PX,
        ];
        g.fillStyle = '#1f2a1f';
        const steps = Math.max(4, Math.round(dist / 20));
        for (let k = 0; k < steps; k++) {
          const [x0, y0] = at(k / steps);
          const [x1, y1] = at((k + 1) / steps);
          plotLine(g, x0, y0, x1, y1);
        }
        const count = Math.max(2, Math.round(dist / SPACING));
        for (let k = 0; k < count; k++) {
          const [x, y] = at((k + 0.5) / count);
          bulb(x, y);
        }
      }
    }
  }

  const timer = reducedMotion()
    ? 0
    : window.setInterval(() => {
        if (!lights.on) return;
        frame++;
        draw();
      }, 450);

  return {
    el,
    svg: root,
    overlay,
    setLights(state) {
      lights = state;
      draw();
    },
    setRooms(lit) {
      rooms = lit;
      draw();
    },
    destroy() {
      clearInterval(timer);
    },
  };
}
