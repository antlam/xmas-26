import type { DayContext } from '../types';
import { loadImage } from '../../lib/assets';
import { fitBox, h, svg } from '../../lib/dom';
import { addToGallery } from '../../lib/gallery';
import { sfx } from '../../lib/sound';
import { load, save } from '../../lib/storage';
import { toast } from '../../lib/ui';
import { blowUp, pixelCanvas, pixelize, svgToImage } from '../../lib/pixel';
import { COLORS, COLOR_NAMES, STYLE_NAMES, elfSvg, ears, hat, shoes, skin, tunic, legs, type Outfit } from './elf';
import './day06.css';
import { type IconName, withIcon } from '../../lib/icons';

type Part = 'hat' | 'ears' | 'tunic' | 'shoes';
const PARTS: { id: Part; label: string; icon: IconName }[] = [
  { id: 'hat', label: 'Hats', icon: 'hat' as IconName },
  { id: 'ears', label: 'Ears', icon: 'ear' as IconName },
  { id: 'tunic', label: 'Tunics', icon: 'shirt' as IconName },
  { id: 'shoes', label: 'Shoes', icon: 'shoe' as IconName },
];
const KEY = 'day06.elves';
const SW = 820;
const SH = 640;
const ELF_X = [150, 410, 670];
const PX = 10; // one art pixel = 10 scene units

const DEFAULTS: Outfit[] = [
  { hat: { style: 0, color: 0 }, ears: { style: 0 }, tunic: { style: 0, color: 1 }, shoes: { style: 0, color: 0 } },
  { hat: { style: 2, color: 1 }, ears: { style: 1 }, tunic: { style: 2, color: 0 }, shoes: { style: 1, color: 3 } },
  { hat: { style: 1, color: 2 }, ears: { style: 2 }, tunic: { style: 3, color: 3 }, shoes: { style: 2, color: 0 } },
];

const PREVIEW_VIEWBOX: Record<Part, string> = {
  hat: '20 -10 220 145',
  ears: '-10 60 260 170',
  tunic: '15 190 210 180',
  shoes: '20 390 200 80',
};

let cleanup: (() => void) | null = null;

async function faceDataUrl(key: string): Promise<string | null> {
  const img = await loadImage(key);
  if (!img) return null;
  try {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const s = Math.max(256 / img.naturalWidth, 256 / img.naturalHeight);
    c.getContext('2d')!.drawImage(img, (256 - img.naturalWidth * s) / 2, (256 - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
    return c.toDataURL('image/png');
  } catch {
    return null;
  }
}

function sceneBackground(): string {
  let doodles = '';
  const spots = [[60, 70], [250, 40], [520, 60], [760, 90], [380, 120], [120, 260], [700, 250], [40, 460], [780, 430], [300, 30], [640, 30]];
  spots.forEach(([x, y], i) => {
    doodles +=
      i % 3 === 0
        ? `<g fill="#c3402e"><circle cx="${x}" cy="${y}" r="6"/><circle cx="${x + 10}" cy="${y + 4}" r="6"/></g><path d="M${x - 4} ${y - 4} q-10 -12 4 -16 q2 8 -4 16z" fill="#9cbf8a"/>`
        : `<path d="M${x} ${y - 12} v24 M${x - 12} ${y} h24 M${x - 8} ${y - 8} l16 16 M${x + 8} ${y - 8} l-16 16" stroke="${i % 2 ? '#edc76a' : '#f6eedd'}" stroke-width="3" stroke-linecap="round" opacity="0.8"/>`;
  });
  return `<rect width="${SW}" height="${SH}" fill="#2d5a3a"/>${doodles}
    <path d="M0 560 Q200 530 410 552 T${SW} 548 V${SH} H0 Z" fill="#efe3c8"/>
    <path d="M0 590 Q260 572 520 592 T${SW} 588 V${SH} H0 Z" fill="#f6eedd"/>`;
}

export async function mount(container: HTMLElement, ctx: DayContext) {
  const names = ctx.content.family.names;
  const faces = await Promise.all([1, 2, 3].map((n) => faceDataUrl(`day06-face-${n}`)));
  if (!container.isConnected) return;

  const saved = load<Outfit[]>(KEY, []);
  const elves: Outfit[] = DEFAULTS.map((d, i) => ({ ...structuredClone(d), ...(saved[i] ?? {}) }));
  let who = 0;
  let part: Part = 'hat';

  const fit = fitBox(container, 1200, 660);
  const box = fit.box;
  box.classList.add('day06');

  const scene = svg('svg', { viewBox: `0 0 ${SW} ${SH}`, width: SW, height: SH, class: 'elf-scene', xmlns: 'http://www.w3.org/2000/svg' });
  // The pixel picture underneath; the SVG on top keeps the names and the click areas.
  const art = pixelCanvas(SW / PX, SH / PX, 'elf-art');
  let small: HTMLCanvasElement | null = null;
  let version = 0;
  const elfGroups = ELF_X.map((x, i) => {
    const g = svg('g', { class: 'elf', transform: `translate(${x - 120} 70)`, role: 'button', tabindex: 0, 'aria-label': `Dress ${names[i]}` }, scene);
    g.addEventListener('click', () => select(i));
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        select(i);
      }
    });
    return g;
  });

  const whoBtns = names.map((n, i) => {
    const b = h('button', { class: 'btn', type: 'button', text: n });
    b.addEventListener('click', () => select(i));
    return b;
  });
  const partBtns = PARTS.map((p) => {
    const b = h('button', { class: 'btn', type: 'button' }, withIcon(p.icon, p.label));
    b.addEventListener('click', () => {
      part = p.id;
      sfx.click();
      paint();
    });
    return b;
  });
  const styleRow = h('div', { class: 'style-row' });
  const colorRow = h('div', { class: 'tool-row' });
  const mix = h('button', { class: 'btn', type: 'button', }, withIcon('dice', 'Mix it up!'));
  const savePic = h('button', { class: 'btn primary big', type: 'button', }, withIcon('camera', 'Save picture'));

  box.append(
    h('div', { class: 'elf-stage' }, [art, scene]),
    h('div', { class: 'tool-panel day06-panel' }, [
      h('div', { class: 'tool-row who-row' }, whoBtns),
      h('div', { class: 'tool-row part-row' }, partBtns),
      styleRow,
      colorRow,
      mix,
      savePic,
    ]),
  );

  function select(i: number) {
    who = i;
    sfx.click();
    paint();
  }

  function apply(fn: (o: Outfit) => void) {
    fn(elves[who]);
    save(KEY, elves);
    sfx.pop();
    paint();
  }

  function renderScene() {
    scene.querySelector('.bg')?.remove();
    const bg = svg('g', { class: 'bg art' });
    bg.innerHTML = sceneBackground();
    scene.prepend(bg);
    elfGroups.forEach((g, i) => {
      g.innerHTML =
        `<ellipse class="ui select-ring" cx="120" cy="468" rx="104" ry="20"/>` +
        `<g class="art">` +
        (i === who ? `<ellipse cx="120" cy="468" rx="104" ry="22" fill="none" stroke="#edc76a" stroke-width="10"/>` : '') +
        `<ellipse cx="120" cy="466" rx="80" ry="10" fill="#2b2218" opacity="0.15"/>` +
        elfSvg(i, elves[i], faces[i]) +
        `</g>` +
        `<text class="name" x="120" y="530">${names[i]}</text>`;
      g.classList.toggle('selected', i === who);
    });
    void drawPixels();
  }

  async function drawPixels() {
    const v = ++version;
    const clone = scene.cloneNode(true) as SVGSVGElement;
    clone.querySelectorAll('.ui, .name').forEach((n) => n.remove());
    try {
      const img = await svgToImage(new XMLSerializer().serializeToString(clone), SW, SH);
      if (v !== version) return;
      small = pixelize(img, SW, SH, PX);
      art.getContext('2d')!.drawImage(small, 0, 0);
    } catch {
      /* keep the last picture */
    }
  }

  function pixelPreview(markup: string, viewBox: string): HTMLCanvasElement {
    const [, , vw, vh] = viewBox.split(' ').map(Number);
    const c = pixelCanvas(vw / PX, vh / PX);
    void svgToImage(markup, vw, vh).then((img) => c.getContext('2d')!.drawImage(pixelize(img, vw, vh, PX, true), 0, 0));
    return c;
  }

  function preview(p: Part, style: number) {
    const o = elves[who];
    const sk = skin(who);
    const c = (n: number) => COLORS[n];
    let body = '';
    if (p === 'hat') body = `<circle cx="120" cy="150" r="60" fill="${sk}" opacity="0.5"/>` + hat(style, c(o.hat.color));
    if (p === 'ears') body = ears(style, sk) + `<circle cx="120" cy="150" r="60" fill="${sk}" stroke="#2b2218" stroke-opacity="0.3" stroke-width="3"/>`;
    if (p === 'tunic') body = tunic(style, c(o.tunic.color), sk);
    if (p === 'shoes') body = legs(c(o.tunic.color)) + shoes(style, c(o.shoes.color));
    return `<svg viewBox="${PREVIEW_VIEWBOX[p]}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
  }

  function paint() {
    renderScene();
    whoBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === who)));
    partBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(PARTS[i].id === part)));
    const current = elves[who][part];
    styleRow.replaceChildren(
      ...STYLE_NAMES[part].map((name, s) => {
        const b = h('button', { class: 'style-btn', type: 'button', 'aria-label': name, 'aria-pressed': String(current.style === s) });
        b.append(pixelPreview(preview(part, s), PREVIEW_VIEWBOX[part]));
        b.addEventListener('click', () => apply((o) => (o[part].style = s)));
        return b;
      }),
    );
    colorRow.hidden = part === 'ears';
    if (part !== 'ears') {
      const cur = elves[who][part] as { color: number };
      colorRow.replaceChildren(
        ...COLORS.map((col, n) => {
          const b = h('button', { class: 'swatch', type: 'button', 'aria-label': COLOR_NAMES[n], 'aria-pressed': String(cur.color === n) });
          b.style.background = col;
          b.addEventListener('click', () => apply((o) => ((o[part] as { color: number }).color = n)));
          return b;
        }),
      );
    }
  }

  mix.addEventListener('click', () => {
    const r = (n: number) => Math.floor(Math.random() * n);
    apply((o) => {
      o.hat = { style: r(4), color: r(6) };
      o.ears = { style: r(4) };
      o.tunic = { style: r(4), color: r(6) };
      o.shoes = { style: r(4), color: r(6) };
    });
    sfx.bonus();
  });

  savePic.addEventListener('click', async () => {
    savePic.disabled = true;
    const ok = await exportPicture();
    savePic.disabled = false;
    sfx.win();
    toast(ok ? 'Say cheese! Saved to your gallery! 🖼️' : 'Great elves! (It could not be saved on this computer.)');
    ctx.say('Say cheese! What a great elf family!');
    ctx.complete();
  });

  async function exportPicture(): Promise<boolean> {
    if (!small) return false;
    try {
      // The pixel picture, blown up with hard edges, and the names in the pixel font.
      const scale = 2;
      const out = blowUp(small, PX * scale);
      const g = out.getContext('2d')!;
      g.font = `${22 * scale}px "Press Start 2P", monospace`;
      g.textAlign = 'center';
      g.fillStyle = '#2b2218';
      ELF_X.forEach((x, i) => g.fillText(names[i], x * scale, 600 * scale));
      return await addToGallery(6, 'Elf Family', out);
    } catch {
      return false;
    }
  }

  paint();
  cleanup = () => fit.destroy();
}

export function unmount() {
  cleanup?.();
  cleanup = null;
}
