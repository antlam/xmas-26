import type { DayContext } from '../types';
import { loadImage } from '../../lib/assets';
import { canvasPoint, fitBox, h, hiDpiCanvas } from '../../lib/dom';
import { addToGallery } from '../../lib/gallery';
import { sfx } from '../../lib/sound';
import { load, save } from '../../lib/storage';
import { toast } from '../../lib/ui';
import { despeckle, pixelize } from '../../lib/pixel';
import './day07.css';
import { withIcon } from '../../lib/icons';

const CW = 900;
const CH = 640;
const KEY = 'day07.strokes';
const STEP = 6; // design px between points along a stroke

const COLORS = [
  { name: 'Green', rgb: [110, 240, 168] },
  { name: 'Teal', rgb: [90, 224, 216] },
  { name: 'Violet', rgb: [181, 140, 255] },
  { name: 'Magic', rgb: [0, 0, 0] }, // cycles through the others along the stroke
  { name: 'Pink', rgb: [255, 132, 196] }, // after Magic so saved strokes keep their colours
];
const MAGIC = 3;
const MAGIC_MIX = [0, 1, 2, 4];

interface Stroke {
  c: number; // colour index
  s: number; // size: 1 thin, 2 wide
  p: number[]; // flat x,y
}

let cleanup: (() => void) | null = null;

/** A soft vertical curtain of light: brightest near the bottom, fading up and to the sides. */
function curtainSprite(rgb: number[]) {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 256;
  const g = c.getContext('2d')!;
  const v = g.createLinearGradient(0, 256, 0, 0);
  const [r, gg, b] = rgb;
  v.addColorStop(0, `rgba(${r},${gg},${b},0)`);
  v.addColorStop(0.08, `rgba(${r},${gg},${b},1)`);
  v.addColorStop(0.35, `rgba(${r},${gg},${b},0.55)`);
  v.addColorStop(1, `rgba(${r},${gg},${b},0)`);
  g.fillStyle = v;
  g.fillRect(0, 0, 32, 256);
  g.globalCompositeOperation = 'destination-in';
  const hz = g.createLinearGradient(0, 0, 32, 0);
  hz.addColorStop(0, 'rgba(0,0,0,0)');
  hz.addColorStop(0.5, 'rgba(0,0,0,1)');
  hz.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = hz;
  g.fillRect(0, 0, 32, 256);
  return c;
}

export async function mount(container: HTMLElement, ctx: DayContext) {
  const house = await loadImage('house');
  if (!container.isConnected) return;

  const fit = fitBox(container, 1200, 660);
  const box = fit.box;
  box.classList.add('day07');

  const sky = hiDpiCanvas(CW, CH, 'paint-canvas layer');
  const aurora = hiDpiCanvas(CW, CH, 'paint-canvas layer');
  const front = hiDpiCanvas(CW, CH, 'paint-canvas layer top');
  const stack = h('div', { class: 'day07-canvas' }, [sky.canvas, aurora.canvas, front.canvas]);

  // Sky: deep pine night with folk stars.
  const gs = sky.g;
  const grad = gs.createLinearGradient(0, 0, 0, CH);
  grad.addColorStop(0, '#0e2017');
  grad.addColorStop(0.7, '#1f4029');
  grad.addColorStop(1, '#2d5a3a');
  gs.fillStyle = grad;
  gs.fillRect(0, 0, CW, CH);
  for (let i = 0; i < 90; i++) {
    gs.fillStyle = i % 4 ? 'rgba(246,238,221,0.8)' : 'rgba(237,199,106,0.9)';
    const x = Math.random() * CW;
    const y = Math.random() * 420;
    const r = Math.random() < 0.15 ? 2 : 1;
    gs.fillRect(x, y, r, r);
  }
  // Foreground: snowy ground and our house (drawn in front of the lights).
  const gf = front.g;
  const hw = 560;
  const hh = (hw * 1000) / 1600;
  const PX = 3.5; // pixel size, in design px, to match the home screen's chunky house
  gf.imageSmoothingEnabled = false;
  if (house) {
    const small = pixelize(house, hw, hh, PX);
    despeckle(small.getContext('2d')!, small.width, small.height);
    gf.drawImage(small, (CW - hw) / 2, CH - hh + 6, hw, hh);
  }
  // Snow in front, with a stepped pixel edge.
  gf.fillStyle = '#f6eedd';
  for (let x = 0; x < CW; x += PX) {
    const t = x / CW;
    const top = (1 - t) ** 2 * (CH - 30) + 2 * (1 - t) * t * (CH - 50) + t * t * (CH - 26);
    gf.fillRect(x, Math.round(top / PX) * PX, PX, CH);
  }

  const sprites = COLORS.map((c) => curtainSprite(c.rgb));
  let strokes = load<Stroke[]>(KEY, []);
  let current: Stroke | null = null;
  let colour = 0;
  let size = 2;

  function drawStrokes(t: number) {
    const g = aurora.g;
    g.clearRect(0, 0, CW, CH);
    g.save();
    g.globalCompositeOperation = 'lighter';
    const all = current ? [...strokes, current] : strokes;
    all.forEach((st, si) => {
      const w = st.s === 1 ? 26 : 46;
      const tall = st.s === 1 ? 150 : 230;
      for (let i = 0; i < st.p.length; i += 2) {
        const k = i / 2;
        const ci = st.c === MAGIC ? MAGIC_MIX[Math.floor((k / 14 + si) % MAGIC_MIX.length)] : st.c;
        // Slow shimmer: each column breathes and sways a little.
        const wave = Math.sin(t * 1.3 + k * 0.22 + si);
        const hgt = tall * (0.82 + 0.18 * wave);
        const x = st.p[i] + Math.sin(t * 0.7 + k * 0.1) * 3;
        const y = st.p[i + 1];
        g.globalAlpha = 0.16 + 0.06 * Math.sin(t * 2 + k * 0.4);
        g.drawImage(sprites[ci], x - w / 2, y - hgt * 0.92, w, hgt);
      }
    });
    g.restore();
  }

  let raf = 0;
  const still = ctx.reducedMotion;
  const loop = (now: number) => {
    drawStrokes(now / 1000);
    raf = requestAnimationFrame(loop);
  };
  const redraw = () => still && drawStrokes(0);
  if (still) drawStrokes(0);
  else raf = requestAnimationFrame(loop);

  // Panel
  const swatches = COLORS.map((c, i) => {
    const b = h('button', { class: `swatch aurora-swatch${i === MAGIC ? ' magic' : ''}`, type: 'button', 'aria-label': `${c.name} lights` });
    if (i !== MAGIC) b.style.background = `rgb(${c.rgb.join(',')})`;
    else b.style.order = '1'; // Magic goes last
    b.addEventListener('click', () => {
      colour = i;
      sfx.click();
      paintTools();
    });
    return b;
  });
  const thin = h('button', { class: 'btn', type: 'button', }, withIcon('thin', 'Thin'));
  const wide = h('button', { class: 'btn', type: 'button', }, withIcon('wide', 'Wide'));
  thin.addEventListener('click', () => ((size = 1), sfx.click(), paintTools()));
  wide.addEventListener('click', () => ((size = 2), sfx.click(), paintTools()));
  const undo = h('button', { class: 'btn', type: 'button', }, withIcon('undo', 'Undo'));
  const clear = h('button', { class: 'btn', type: 'button', }, withIcon('broom', 'Clear'));
  const done = h('button', { class: 'btn primary big', type: 'button', }, withIcon('star', 'Done!'));

  box.append(
    stack,
    h('div', { class: 'tool-panel day07-panel' }, [
      h('h3', { text: 'Colours' }),
      h('div', { class: 'tool-row' }, swatches),
      h('h3', { text: 'Brush' }),
      h('div', { class: 'tool-row' }, [thin, wide]),
      h('div', { class: 'tool-row' }, [undo, clear]),
      done,
    ]),
  );

  function paintTools() {
    swatches.forEach((s, i) => s.setAttribute('aria-pressed', String(i === colour)));
    thin.setAttribute('aria-pressed', String(size === 1));
    wide.setAttribute('aria-pressed', String(size === 2));
    undo.disabled = strokes.length === 0;
    clear.disabled = strokes.length === 0;
  }

  const pt = (e: PointerEvent) => canvasPoint(front.canvas, e, CW, CH);
  front.canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    front.canvas.setPointerCapture(e.pointerId);
    const { x, y } = pt(e);
    current = { c: colour, s: size, p: [Math.round(x), Math.round(y)] };
    sfx.plink(Math.floor(Math.random() * 6));
    redraw();
  });
  front.canvas.addEventListener('pointermove', (e) => {
    if (!current) return;
    const { x, y } = pt(e);
    const p = current.p;
    let lx = p[p.length - 2];
    let ly = p[p.length - 1];
    let d = Math.hypot(x - lx, y - ly);
    // Fill in evenly spaced points so fast drags stay smooth.
    while (d >= STEP) {
      lx += ((x - lx) / d) * STEP;
      ly += ((y - ly) / d) * STEP;
      p.push(Math.round(lx), Math.round(ly));
      d = Math.hypot(x - lx, y - ly);
    }
    redraw();
  });
  const end = () => {
    if (!current) return;
    strokes.push(current);
    current = null;
    save(KEY, strokes);
    paintTools();
    redraw();
  };
  front.canvas.addEventListener('pointerup', end);
  front.canvas.addEventListener('pointercancel', end);

  undo.addEventListener('click', () => {
    strokes.pop();
    save(KEY, strokes);
    sfx.click();
    paintTools();
    redraw();
  });
  clear.addEventListener('click', () => {
    strokes = [];
    save(KEY, strokes);
    sfx.click();
    paintTools();
    redraw();
  });
  done.addEventListener('click', async () => {
    const out = document.createElement('canvas');
    out.width = sky.canvas.width;
    out.height = sky.canvas.height;
    const g = out.getContext('2d')!;
    g.drawImage(sky.canvas, 0, 0);
    g.drawImage(aurora.canvas, 0, 0);
    g.drawImage(front.canvas, 0, 0);
    done.disabled = true;
    const ok = await addToGallery(7, 'Northern Lights', out);
    done.disabled = false;
    sfx.win();
    toast(ok ? 'So magical! Saved to your gallery! 🖼️' : 'So magical! (It could not be saved on this computer.)');
    ctx.say('So magical! What beautiful northern lights!');
    ctx.complete();
  });

  paintTools();
  cleanup = () => {
    cancelAnimationFrame(raf);
    fit.destroy();
  };
}

export function unmount() {
  cleanup?.();
  cleanup = null;
}
