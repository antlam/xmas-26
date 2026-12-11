import type { DayContext } from '../types';
import { loadImage } from '../../lib/assets';
import { canvasPoint, fitBox, h, hiDpiCanvas, pick, rand } from '../../lib/dom';
import { addToGallery } from '../../lib/gallery';
import { sfx } from '../../lib/sound';
import { load, save } from '../../lib/storage';
import { toast } from '../../lib/ui';
import { drawCandy, CANDIES, type Candy } from './candy';
import './day04.css';
import { withIcon } from '../../lib/icons';

const CW = 900; // canvas design size
const CH = 640;
const KEY = 'day04.actions';

const ICING = [
  { name: 'White', color: '#fffaf0' },
  { name: 'Pink', color: '#f7b8c4' },
  { name: 'Red', color: '#d9473a' },
  { name: 'Green', color: '#8fc27c' },
  { name: 'Yellow', color: '#f5d27a' },
  { name: 'Blue', color: '#9fd3e6' },
];
const SPRINKLE_COLORS = ['#fffaf0', '#f7b8c4', '#d9473a', '#8fc27c', '#f5d27a', '#9fd3e6'];

type Action =
  | { t: 'pipe'; c: string; p: number[] } // flat x,y list
  | { t: 'sprinkle'; s: number[] } // x, y, angle*100, colour index
  | { t: 'stamp'; k: Candy; x: number; y: number; r: number };

type Tool = 'pipe' | 'sprinkle' | 'stamp';

let cleanup: (() => void) | null = null;

function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

function tracePath(g: CanvasRenderingContext2D, p: number[], dx = 0, dy = 0) {
  g.beginPath();
  g.moveTo(p[0] + dx, p[1] + dy);
  if (p.length === 2) g.lineTo(p[0] + dx + 0.1, p[1] + dy);
  for (let i = 2; i < p.length - 2; i += 2) {
    // Smooth through midpoints.
    const mx = (p[i] + p[i + 2]) / 2;
    const my = (p[i + 1] + p[i + 3]) / 2;
    g.quadraticCurveTo(p[i] + dx, p[i + 1] + dy, mx + dx, my + dy);
  }
  if (p.length > 2) g.lineTo(p[p.length - 2] + dx, p[p.length - 1] + dy);
}

/** Piped icing: a soft shadow, the icing, then a shiny highlight. */
function drawAction(g: CanvasRenderingContext2D, a: Action) {
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (a.t === 'pipe') {
    g.strokeStyle = 'rgba(60,30,10,0.35)';
    g.lineWidth = 15;
    tracePath(g, a.p, 2, 3);
    g.stroke();
    g.strokeStyle = shade(a.c, -25);
    g.lineWidth = 14;
    tracePath(g, a.p);
    g.stroke();
    g.strokeStyle = a.c;
    g.lineWidth = 10;
    tracePath(g, a.p, -1, -1);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.65)';
    g.lineWidth = 3;
    tracePath(g, a.p, -2.5, -3);
    g.stroke();
  } else if (a.t === 'sprinkle') {
    for (let i = 0; i < a.s.length; i += 4) {
      g.save();
      g.translate(a.s[i], a.s[i + 1]);
      g.rotate(a.s[i + 2] / 100);
      g.fillStyle = 'rgba(60,30,10,0.3)';
      g.fillRect(-4, -0.5, 9, 4);
      g.fillStyle = SPRINKLE_COLORS[a.s[i + 3] % SPRINKLE_COLORS.length];
      g.beginPath();
      g.roundRect(-5, -2, 10, 4, 2);
      g.fill();
      g.restore();
    }
  } else {
    drawCandy(g, a.k, a.x, a.y, a.r, 1.6);
  }
  g.restore();
}

/**
 * Placeholder gingerbread house, used until day04-gingerbread-house.png exists.
 * Shaped like our bungalow: a wide, low house with a hip roof, a tall chimney up
 * the outside of the left wall, two big windows and a raised front door with
 * steps coming down to the left.
 */
function drawPlaceholderHouse(g: CanvasRenderingContext2D) {
  const ginger = '#c98b52';
  const dark = '#b97a44';
  const edge = '#8f5a2f';
  const glow = '#f5d27a';
  g.lineJoin = 'round';
  g.strokeStyle = edge;
  g.lineWidth = 8;
  const shape = (fill: string, draw: () => void) => {
    g.fillStyle = fill;
    g.beginPath();
    draw();
    g.fill();
    g.stroke();
  };
  // walls: the upper storey, and a darker lower band
  shape(ginger, () => g.roundRect(140, 320, 620, 265, 8));
  shape(dark, () => g.rect(140, 470, 620, 115));
  // tall chimney up the outside of the left wall
  shape(ginger, () => g.roundRect(92, 110, 56, 475, 6));
  shape(edge, () => g.rect(86, 100, 68, 18));
  // hip roof
  shape(dark, () => {
    g.moveTo(100, 330);
    g.lineTo(270, 180);
    g.lineTo(640, 180);
    g.lineTo(800, 330);
    g.closePath();
  });
  // windows: narrow, wide, narrow
  const windowAt = (x: number, panes: number[]) => {
    let px = x;
    for (const w of panes) {
      shape(glow, () => g.roundRect(px, 360, w, 82, 6));
      px += w + 8;
    }
  };
  windowAt(190, [44, 100, 44]);
  windowAt(560, [40, 90, 40]);
  // porch: raised floor, door, post and steps down to the left
  shape(dark, () => g.rect(430, 470, 110, 115));
  shape(edge, () => g.roundRect(444, 352, 66, 118, 6));
  shape(glow, () => g.roundRect(458, 366, 38, 26, 4));
  g.fillStyle = edge;
  g.fillRect(522, 340, 10, 130);
  for (let i = 0; i < 4; i++) {
    const sx = 330 + i * 25;
    const sy = 585 - (i + 1) * 29;
    shape(ginger, () => g.rect(sx, sy, 430 - sx, 585 - sy));
  }
  // cookie freckles on the walls, avoiding the windows and door
  g.fillStyle = '#a8703c';
  const clear = [
    [186, 356, 210, 90],
    [556, 356, 186, 90],
    [326, 352, 214, 233],
  ];
  let placed = 0;
  while (placed < 70) {
    const x = rand(150, 750);
    const y = rand(330, 575);
    if (clear.some(([cx, cy, cw, ch]) => x > cx && x < cx + cw && y > cy && y < cy + ch)) continue;
    g.beginPath();
    g.arc(x, y, 1.6, 0, Math.PI * 2);
    g.fill();
    placed++;
  }
}

export async function mount(container: HTMLElement, ctx: DayContext) {
  const fit = fitBox(container, 1200, 660);
  const box = fit.box;
  box.classList.add('day04');

  const bg = hiDpiCanvas(CW, CH, 'paint-canvas layer');
  const done = hiDpiCanvas(CW, CH, 'paint-canvas layer');
  const live = hiDpiCanvas(CW, CH, 'paint-canvas layer top');
  const stack = h('div', { class: 'day04-canvas' }, [bg.canvas, done.canvas, live.canvas]);

  // Background: folk-dot pine, snowy ground, then the gingerbread house.
  const g0 = bg.g;
  g0.fillStyle = '#2d5a3a';
  g0.fillRect(0, 0, CW, CH);
  g0.fillStyle = 'rgba(246,238,221,0.18)';
  for (let y = 20; y < CH; y += 46) for (let x = (y / 46) % 2 ? 40 : 17; x < CW; x += 46) g0.fillRect(x, y, 4, 4);
  g0.fillStyle = '#f6eedd';
  g0.beginPath();
  g0.moveTo(0, 580);
  g0.quadraticCurveTo(450, 550, CW, 585);
  g0.lineTo(CW, CH);
  g0.lineTo(0, CH);
  g0.fill();
  const art = await loadImage('day04-gingerbread-house');
  if (!container.isConnected) return;
  if (art) {
    const s = Math.min((CW - 120) / art.naturalWidth, (CH - 60) / art.naturalHeight);
    g0.drawImage(art, (CW - art.naturalWidth * s) / 2, CH - 30 - art.naturalHeight * s, art.naturalWidth * s, art.naturalHeight * s);
  } else drawPlaceholderHouse(g0);

  // Tool panel
  let tool: Tool = 'pipe';
  let icing = ICING[0].color;
  let candy: Candy = 'gumdrop';
  const toolBtns = {
    pipe: h('button', { class: 'btn', type: 'button', }, withIcon('drop', 'Icing')),
    sprinkle: h('button', { class: 'btn', type: 'button', }, withIcon('sparkle', 'Sprinkles')),
    stamp: h('button', { class: 'btn', type: 'button', }, withIcon('candy', 'Candy')),
  };
  const swatches = ICING.map((c) => {
    const b = h('button', { class: 'swatch', type: 'button', 'aria-label': `${c.name} icing` });
    b.style.background = c.color;
    b.addEventListener('click', () => {
      icing = c.color;
      tool = 'pipe';
      sfx.click();
      paintTools();
    });
    return b;
  });
  const candyBtns = CANDIES.map((k) => {
    const { canvas, g } = hiDpiCanvas(52, 52);
    drawCandy(g, k, 26, 26, 0);
    const b = h('button', { class: 'candy-btn', type: 'button', 'aria-label': k }, [canvas]);
    b.addEventListener('click', () => {
      candy = k;
      tool = 'stamp';
      sfx.click();
      paintTools();
    });
    return { k, b };
  });
  const colourRow = h('div', { class: 'tool-row' }, swatches);
  const candyRow = h('div', { class: 'tool-row candy-row' }, candyBtns.map((c) => c.b));
  const undo = h('button', { class: 'btn', type: 'button', }, withIcon('undo', 'Undo'));
  const clear = h('button', { class: 'btn', type: 'button', }, withIcon('broom', 'Clear'));
  const doneBtn = h('button', { class: 'btn primary big', type: 'button', }, withIcon('star', 'Done!'));

  (Object.keys(toolBtns) as Tool[]).forEach((t) =>
    toolBtns[t].addEventListener('click', () => {
      tool = t;
      sfx.click();
      paintTools();
    }),
  );

  box.append(
    stack,
    h('div', { class: 'tool-panel day04-panel' }, [
      h('div', { class: 'tool-row' }, Object.values(toolBtns)),
      colourRow,
      candyRow,
      h('div', { class: 'tool-row' }, [undo, clear]),
      doneBtn,
    ]),
  );

  function paintTools() {
    (Object.keys(toolBtns) as Tool[]).forEach((t) => toolBtns[t].setAttribute('aria-pressed', String(t === tool)));
    colourRow.hidden = tool !== 'pipe';
    candyRow.hidden = tool !== 'stamp';
    swatches.forEach((s, i) => s.setAttribute('aria-pressed', String(ICING[i].color === icing)));
    candyBtns.forEach(({ k, b }) => b.setAttribute('aria-pressed', String(k === candy)));
    undo.disabled = actions.length === 0;
    clear.disabled = actions.length === 0;
    stack.dataset.tool = tool;
  }

  // Drawing
  let actions = load<Action[]>(KEY, []);
  function redraw() {
    done.g.clearRect(0, 0, CW, CH);
    actions.forEach((a) => drawAction(done.g, a));
  }
  function commit(a: Action) {
    actions.push(a);
    drawAction(done.g, a);
    save(KEY, actions);
    paintTools();
  }

  let current: Action | null = null;
  let lastSpray = 0;
  const pt = (e: PointerEvent) => canvasPoint(live.canvas, e, CW, CH);
  const spray = (x: number, y: number, s: number[]) => {
    for (let i = 0; i < 3; i++) s.push(Math.round(x + rand(-22, 22)), Math.round(y + rand(-22, 22)), Math.round(rand(0, 314)), Math.floor(rand(0, 6)));
  };

  live.canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    live.canvas.setPointerCapture(e.pointerId);
    const { x, y } = pt(e);
    if (tool === 'stamp') {
      commit({ t: 'stamp', k: candy, x: Math.round(x), y: Math.round(y), r: Math.round(rand(-30, 30)) / 100 });
      sfx.pop();
      return;
    }
    current = tool === 'pipe' ? { t: 'pipe', c: icing, p: [Math.round(x), Math.round(y)] } : { t: 'sprinkle', s: [] };
    if (current.t === 'sprinkle') spray(x, y, current.s);
    sfx.click();
    drawLive();
  });
  live.canvas.addEventListener('pointermove', (e) => {
    if (!current) return;
    const { x, y } = pt(e);
    if (current.t === 'pipe') {
      const p = current.p;
      if (Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) < 3) return;
      p.push(Math.round(x), Math.round(y));
    } else if (current.t === 'sprinkle') {
      const now = performance.now();
      if (now - lastSpray < 30) return;
      lastSpray = now;
      spray(x, y, current.s);
    }
    drawLive();
  });
  const end = () => {
    if (!current) return;
    const a = current;
    current = null;
    live.g.clearRect(0, 0, CW, CH);
    commit(a);
  };
  live.canvas.addEventListener('pointerup', end);
  live.canvas.addEventListener('pointercancel', end);
  function drawLive() {
    live.g.clearRect(0, 0, CW, CH);
    if (current) drawAction(live.g, current);
  }

  undo.addEventListener('click', () => {
    actions.pop();
    save(KEY, actions);
    redraw();
    sfx.click();
    paintTools();
  });
  clear.addEventListener('click', () => {
    actions = [];
    save(KEY, actions);
    redraw();
    sfx.click();
    paintTools();
  });
  doneBtn.addEventListener('click', async () => {
    const out = document.createElement('canvas');
    out.width = bg.canvas.width;
    out.height = bg.canvas.height;
    const g = out.getContext('2d')!;
    g.drawImage(bg.canvas, 0, 0);
    g.drawImage(done.canvas, 0, 0);
    doneBtn.disabled = true;
    const ok = await addToGallery(4, 'Gingerbread House', out);
    doneBtn.disabled = false;
    sfx.win();
    toast(ok ? pick(['Yum! Saved to your gallery! 🖼️', 'Delicious! Saved to your gallery! 🖼️']) : 'Looks yummy! (It could not be saved on this computer.)');
    ctx.say('Yum! What a beautiful gingerbread house!');
    ctx.complete();
  });

  redraw();
  paintTools();
  cleanup = () => fit.destroy();
}

export function unmount() {
  cleanup?.();
  cleanup = null;
}
