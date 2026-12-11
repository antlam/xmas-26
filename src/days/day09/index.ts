import type { DayContext } from '../types';
import { canvasPoint, fitBox, h, hiDpiCanvas } from '../../lib/dom';
import { addToGallery } from '../../lib/gallery';
import { sfx } from '../../lib/sound';
import { KEYS, load, save } from '../../lib/storage';
import { toast } from '../../lib/ui';
import './day09.css';
import { withIcon } from '../../lib/icons';

const S = 640; // square canvas, design px
const C = S / 2;
const KEY = 'day09.strokes';
const MAX_HOME_FLAKES = 8;

const COLORS = [
  { name: 'Snow white', c: '#ffffff' },
  { name: 'Ice blue', c: '#bfe8ff' },
  { name: 'Frost', c: '#7fd6f0' },
  { name: 'Lilac', c: '#c9b8ff' },
  { name: 'Gold', c: '#f5d27a' },
];
const SIZES = [
  { label: 'Thin', w: 3 },
  { label: 'Medium', w: 6 },
  { label: 'Thick', w: 11 },
];
const FOLDS = [4, 6, 8, 12];

interface Stroke {
  c: string;
  w: number;
  n: number; // folds
  m: boolean; // mirror
  p: number[]; // flat x,y relative to the centre
}

let cleanup: (() => void) | null = null;

function trace(g: CanvasRenderingContext2D, p: number[]) {
  g.beginPath();
  g.moveTo(p[0], p[1]);
  if (p.length === 2) g.lineTo(p[0] + 0.1, p[1]);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
}

/** Draws a stroke n times around the centre (and mirrored), as a glowing line. */
function drawStroke(g: CanvasRenderingContext2D, st: Stroke, cx: number, cy: number, scale = 1, glow = true) {
  g.save();
  g.translate(cx, cy);
  g.scale(scale, scale);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (let k = 0; k < st.n; k++) {
    for (const mirror of st.m ? [1, -1] : [1]) {
      g.save();
      g.rotate((k * Math.PI * 2) / st.n);
      g.scale(mirror, 1);
      trace(g, st.p);
      if (glow) {
        g.shadowColor = st.c;
        g.shadowBlur = 14;
        g.strokeStyle = st.c;
        g.globalAlpha = 0.55;
        g.lineWidth = st.w * 2.2;
        g.stroke();
      }
      g.shadowBlur = 0;
      g.globalAlpha = 1;
      g.strokeStyle = st.c;
      g.lineWidth = st.w;
      g.stroke();
      g.restore();
    }
  }
  g.restore();
}

export function mount(container: HTMLElement, ctx: DayContext) {
  const fit = fitBox(container, 1200, 660);
  const box = fit.box;
  box.classList.add('day09');

  const bg = hiDpiCanvas(S, S, 'paint-canvas layer');
  const done = hiDpiCanvas(S, S, 'paint-canvas layer');
  const live = hiDpiCanvas(S, S, 'paint-canvas layer top');
  const stack = h('div', { class: 'day09-canvas' }, [bg.canvas, done.canvas, live.canvas]);

  let folds = 6;
  let mirror = true;
  let colour = COLORS[0].c;
  let width = SIZES[1].w;
  let strokes = load<Stroke[]>(KEY, []);
  let current: Stroke | null = null;

  // Night sky plus faint guides showing the slices.
  function drawBackground() {
    const g = bg.g;
    const grad = g.createRadialGradient(C, C, 40, C, C, S * 0.75);
    grad.addColorStop(0, '#1f4029');
    grad.addColorStop(1, '#0e2017');
    g.fillStyle = grad;
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 70; i++) {
      g.fillStyle = i % 5 ? 'rgba(246,238,221,0.6)' : 'rgba(245,210,122,0.8)';
      g.fillRect(Math.random() * S, Math.random() * S, 1.5, 1.5);
    }
  }
  function drawGuides() {
    const g = bg.g;
    drawBackground();
    g.save();
    g.translate(C, C);
    g.strokeStyle = 'rgba(191,232,255,0.16)';
    g.lineWidth = 1.5;
    g.setLineDash([6, 8]);
    const slices = mirror ? folds * 2 : folds;
    for (let k = 0; k < slices; k++) {
      g.rotate((Math.PI * 2) / slices);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -C + 12);
      g.stroke();
    }
    g.setLineDash([]);
    g.beginPath();
    g.arc(0, 0, C - 12, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = 'rgba(191,232,255,0.4)';
    g.beginPath();
    g.arc(0, 0, 4, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  function redraw() {
    done.g.clearRect(0, 0, S, S);
    strokes.forEach((st) => drawStroke(done.g, st, C, C));
  }

  // Panel
  const foldBtns = FOLDS.map((n) => {
    const b = h('button', { class: 'btn', type: 'button', text: String(n) });
    b.addEventListener('click', () => ((folds = n), sfx.click(), drawGuides(), paint()));
    return b;
  });
  const mirrorBtn = h('button', { class: 'btn', type: 'button', }, withIcon('mirror', 'Mirror'));
  mirrorBtn.addEventListener('click', () => ((mirror = !mirror), sfx.click(), drawGuides(), paint()));
  const swatches = COLORS.map((col) => {
    const b = h('button', { class: 'swatch', type: 'button', 'aria-label': col.name });
    b.style.background = col.c;
    b.style.color = col.c;
    b.addEventListener('click', () => ((colour = col.c), sfx.click(), paint()));
    return b;
  });
  const sizeBtns = SIZES.map((s) => {
    const b = h('button', { class: 'btn size-btn', type: 'button', 'aria-label': s.label }, [h('i')]);
    (b.firstChild as HTMLElement).style.height = `${s.w + 2}px`;
    b.addEventListener('click', () => ((width = s.w), sfx.click(), paint()));
    return b;
  });
  const undo = h('button', { class: 'btn', type: 'button', }, withIcon('undo', 'Undo'));
  const clear = h('button', { class: 'btn', type: 'button', }, withIcon('broom', 'Clear'));
  const doneBtn = h('button', { class: 'btn primary big', type: 'button', }, withIcon('snowflake', 'Done!'));

  box.append(
    h('div', { class: 'tool-panel day09-left' }, [
      h('h3', { text: 'Slices' }),
      h('div', { class: 'tool-row' }, foldBtns),
      mirrorBtn,
      h('h3', { text: 'Brush' }),
      h('div', { class: 'tool-row' }, sizeBtns),
    ]),
    stack,
    h('div', { class: 'tool-panel day09-right' }, [
      h('h3', { text: 'Colours' }),
      h('div', { class: 'tool-row' }, swatches),
      h('div', { class: 'tool-row' }, [undo, clear]),
      doneBtn,
    ]),
  );

  function paint() {
    foldBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(FOLDS[i] === folds)));
    mirrorBtn.setAttribute('aria-pressed', String(mirror));
    swatches.forEach((b, i) => b.setAttribute('aria-pressed', String(COLORS[i].c === colour)));
    sizeBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(SIZES[i].w === width)));
    undo.disabled = strokes.length === 0;
    clear.disabled = strokes.length === 0;
    doneBtn.disabled = strokes.length === 0;
  }

  const pt = (e: PointerEvent) => {
    const p = canvasPoint(live.canvas, e, S, S);
    return [Math.round(p.x - C), Math.round(p.y - C)];
  };
  function drawLive() {
    live.g.clearRect(0, 0, S, S);
    if (current) drawStroke(live.g, current, C, C);
  }
  live.canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    live.canvas.setPointerCapture(e.pointerId);
    current = { c: colour, w: width, n: folds, m: mirror, p: pt(e) };
    sfx.plink(Math.floor(Math.random() * 6));
    drawLive();
  });
  live.canvas.addEventListener('pointermove', (e) => {
    if (!current) return;
    const [x, y] = pt(e);
    const p = current.p;
    if (Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) < 2) return;
    p.push(x, y);
    drawLive();
  });
  const end = () => {
    if (!current) return;
    strokes.push(current);
    drawStroke(done.g, current, C, C);
    current = null;
    live.g.clearRect(0, 0, S, S);
    save(KEY, strokes);
    paint();
  };
  live.canvas.addEventListener('pointerup', end);
  live.canvas.addEventListener('pointercancel', end);

  undo.addEventListener('click', () => {
    strokes.pop();
    save(KEY, strokes);
    redraw();
    sfx.click();
    paint();
  });
  clear.addEventListener('click', () => {
    strokes = [];
    save(KEY, strokes);
    redraw();
    sfx.click();
    paint();
  });

  doneBtn.addEventListener('click', async () => {
    // Full picture for the gallery: sky (without guides) plus the snowflake.
    drawBackground();
    const out = document.createElement('canvas');
    out.width = bg.canvas.width;
    out.height = bg.canvas.height;
    const g = out.getContext('2d')!;
    g.drawImage(bg.canvas, 0, 0);
    g.drawImage(done.canvas, 0, 0);
    drawGuides();

    // A small see-through version that drifts in the home-screen snowfall.
    const small = document.createElement('canvas');
    small.width = 128;
    small.height = 128;
    const sg = small.getContext('2d')!;
    strokes.forEach((st) => drawStroke(sg, { ...st, w: Math.max(2.5, st.w * 0.6) }, 64, 64, 128 / S, false));
    const flakes = load<string[]>(KEYS.flakes, []);
    flakes.push(small.toDataURL('image/png'));
    save(KEYS.flakes, flakes.slice(-MAX_HOME_FLAKES));

    doneBtn.disabled = true;
    const ok = await addToGallery(9, 'Snowflake', out);
    doneBtn.disabled = false;
    sfx.win();
    toast(ok ? 'Beautiful! It\'s falling on our house now ❄️' : 'Beautiful! It\'s falling on our house now ❄️ (the picture could not be saved here)');
    ctx.say('Beautiful! Your snowflake is falling on our house now.');
    ctx.complete();
  });

  drawGuides();
  redraw();
  paint();
  cleanup = () => fit.destroy();
}

export function unmount() {
  cleanup?.();
  cleanup = null;
}
