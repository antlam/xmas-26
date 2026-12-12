// Day 6: Elf Yourselves. Dress three elves and the family pet. Chibi pixel
// sprites with a dark outline, on the same pale icy background as the snowglobe.
import type { DayContext } from '../types';
import { fitBox, h } from '../../lib/dom';
import { addToGallery } from '../../lib/gallery';
import { sfx } from '../../lib/sound';
import { load, remove, save } from '../../lib/storage';
import { toast } from '../../lib/ui';
import { blowUp } from '../../lib/pixel';
import { ICE, ICE_LIGHT, SNOW, gridCanvas, mosaic, rng } from '../../lib/flat';
import { COLORS, COLOR_NAMES, PET_STYLE_NAMES, SPRITE_H, SPRITE_W, STYLE_NAMES, type Outfit } from './elf';
import { DRAFT_NAMES_KEY, DRAFT_OUTFITS_KEY, KID, NAMES_KEY, OUTFITS_KEY, PET, familySprite as sprite, loadNames, loadOutfits } from './family';
import './day06.css';
import { type IconName, setLabel, withIcon } from '../../lib/icons';

type Part = 'hat' | 'ears' | 'tunic' | 'shoes' | 'extra';
const PARTS: { id: Part; label: string; icon: IconName }[] = [
  { id: 'hat', label: 'Hats', icon: 'hat' },
  { id: 'ears', label: 'Ears', icon: 'ear' },
  { id: 'tunic', label: 'Tunics', icon: 'shirt' },
  { id: 'shoes', label: 'Shoes', icon: 'shoe' },
  { id: 'extra', label: 'Accessories', icon: 'gift' },
];
/** What each part is called for the pet, in place of the elf's. */
const PET_PARTS: Record<Part, { label: string; icon: IconName }> = {
  hat: { label: 'Hats', icon: 'hat' },
  ears: { label: 'Dog / Cat', icon: 'paw' },
  tunic: { label: 'Sweaters', icon: 'shirt' },
  shoes: { label: 'Collars', icon: 'bell' },
  extra: { label: 'Accessories', icon: 'gift' },
};

const PX = 13; // one art pixel = 13 design pixels
const ART_W = 64;
const ART_H = 50;
const STAGE_W = ART_W * PX; // 832
const STAGE_H = 640;
const GROUND = 42; // first row of snowy ground
const TOP = GROUND - SPRITE_H; // sprites stand with their outline on the ground
const ORIGINS = [0, 16, 32, 48]; // left column of each character
const centreX = (i: number) => (ORIGINS[i] + SPRITE_W / 2) * PX;

/** Which rows of the sprite each part's preview shows. */
const CROP: Record<Part, [number, number]> = { hat: [0, 10], ears: [5, 10], tunic: [13, 9], shoes: [20, 6], extra: [9, 14] };
const KID_CROP: Record<Part, [number, number]> = { hat: [3, 10], ears: [8, 10], tunic: [16, 8], shoes: [20, 6], extra: [10, 14] };
const PET_CROP: Record<Part, [number, number]> = { hat: [4, 13], ears: [8, 18], tunic: [16, 10], shoes: [10, 13], extra: [12, 14] };


let cleanup: (() => void) | null = null;

export function mount(container: HTMLElement, ctx: DayContext) {
  const defaultNames = [...ctx.content.family.names, ctx.content.family.pet];
  // Pick up unsaved changes from last time, else what was last saved.
  const hasDraft = load<unknown>(DRAFT_OUTFITS_KEY, null) !== null || load<unknown>(DRAFT_NAMES_KEY, null) !== null;
  const names = hasDraft ? loadNames(defaultNames, DRAFT_NAMES_KEY) : loadNames(defaultNames);
  const elves: Outfit[] = hasDraft ? loadOutfits(DRAFT_OUTFITS_KEY) : loadOutfits();
  let who = 0;
  let part: Part = 'hat';

  const fit = fitBox(container, 1200, 660);
  const box = fit.box;
  box.classList.add('day06');

  const art = document.createElement('canvas');
  art.width = ART_W;
  art.height = ART_H;
  art.className = 'pixel elf-art';
  art.style.width = `${ART_W * PX}px`;
  art.style.height = `${ART_H * PX}px`;
  const g = art.getContext('2d')!;

  // A click area over each character.
  const hits = ORIGINS.map((o, i) => {
    const b = h('button', { class: 'elf-hit', type: 'button', 'aria-label': `Dress ${names[i]}` });
    Object.assign(b.style, { left: `${o * PX}px`, top: `${TOP * PX}px`, width: `${SPRITE_W * PX}px`, height: `${SPRITE_H * PX}px` });
    b.addEventListener('click', () => select(i));
    return b;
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
  const mix = h('button', { class: 'btn', type: 'button' }, withIcon('dice', 'Mix it up!'));
  const savePic = h('button', { class: 'btn primary big', type: 'button' }, withIcon('camera', 'Save'));

  // Editable names under the characters: click and type.
  const nameInputs = names.map((n, i) => {
    const input = h('input', {
      class: 'elf-name',
      type: 'text',
      value: n,
      maxlength: '12',
      spellcheck: 'false',
      autocomplete: 'off',
      'aria-label': `Name for elf ${i + 1}`,
      title: 'Click to change the name',
    });
    input.style.left = `${centreX(i) - 98}px`;
    input.addEventListener('input', () => {
      names[i] = input.value.trim() || defaultNames[i];
      saveDraft();
      whoBtns[i].textContent = names[i];
      hits[i].setAttribute('aria-label', `Dress ${names[i]}`);
    });
    input.addEventListener('blur', () => {
      if (!input.value.trim()) input.value = names[i];
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') input.blur();
    });
    return input;
  });

  // A red caret bobbing over whoever is being dressed.
  const caret = gridCanvas(['rrrrrrr', '.rrrrr.', '..rrr..', '...r...'], { r: '#d23a32' }, 'elf-caret');
  caret.style.width = `${7 * PX}px`;
  caret.style.height = `${4 * PX}px`;
  caret.setAttribute('aria-hidden', 'true');
  const stage = h('div', { class: 'elf-stage' }, [art, ...hits, caret, ...nameInputs]);
  stage.style.width = `${STAGE_W}px`;
  stage.style.height = `${STAGE_H}px`;
  box.append(
    stage,
    h('div', { class: 'tool-panel day06-panel' }, [
      h('div', { class: 'tool-row who-row' }, whoBtns),
      h('div', { class: 'tool-row part-row' }, partBtns),
      styleRow,
      colorRow,
      mix,
      savePic,
    ]),
  );

  // The background never changes: draw it once and copy it in each time.
  const bg = document.createElement('canvas');
  bg.width = ART_W;
  bg.height = ART_H;
  {
    const b = bg.getContext('2d')!;
    const rand = rng(6);
    mosaic(b, 0, 0, ART_W, GROUND - 4, 2, ICE, rand);
    mosaic(b, 0, GROUND - 4, ART_W, 4, 2, ICE_LIGHT, rand);
    mosaic(b, 0, GROUND, ART_W, ART_H - GROUND, 1, SNOW, rand);
  }

  function drawScene() {
    g.clearRect(0, 0, ART_W, ART_H);
    g.drawImage(bg, 0, 0);
    ORIGINS.forEach((o, i) => {
      // A gold spot under whoever is being dressed, a soft shadow under the others.
      if (i === who) {
        g.fillStyle = '#f2c94c';
        g.fillRect(o + 3, GROUND + 1, 10, 1);
        g.fillRect(o + 2, GROUND + 2, 12, 1);
      } else {
        g.fillStyle = '#d5e5ef';
        g.fillRect(o + 4, GROUND, 8, 1);
      }
      sprite(i, elves[i]).draw(g, o, TOP);
    });
  }

  function select(i: number) {
    who = i;
    sfx.click();
    paint();
  }

  function apply(fn: (o: Outfit) => void) {
    fn(elves[who]);
    saveDraft();
    sfx.pop();
    paint();
  }

  /** A crop of the current character wearing one style option. */
  function preview(p: Part, style: number): HTMLCanvasElement {
    const o = structuredClone(elves[who]);
    o[p].style = style;
    const full = document.createElement('canvas');
    full.width = SPRITE_W;
    full.height = SPRITE_H;
    sprite(who, o).draw(full.getContext('2d')!);
    const [y, hh] = (who === PET ? PET_CROP : who === KID ? KID_CROP : CROP)[p];
    const c = document.createElement('canvas');
    c.width = SPRITE_W;
    c.height = hh;
    c.className = 'pixel';
    c.getContext('2d')!.drawImage(full, 0, y, SPRITE_W, hh, 0, 0, SPRITE_W, hh);
    return c;
  }

  function paint() {
    drawScene();
    hits.forEach((b, i) => b.classList.toggle('selected', i === who));
    // Sit the caret just above the top of their hat (or ears).
    const top = Math.min(...[...sprite(who, elves[who]).px.keys()].map((k) => Number(k.split(',')[1])));
    caret.style.left = `${centreX(who) - 3.5 * PX}px`;
    caret.style.top = `${(TOP + top - 9) * PX}px`;
    whoBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === who)));
    partBtns.forEach((b, i) => {
      b.setAttribute('aria-pressed', String(PARTS[i].id === part));
      const lab = who === PET ? PET_PARTS[PARTS[i].id] : PARTS[i];
      setLabel(b, lab.icon, lab.label);
    });
    const current = elves[who][part];
    const styleNames = who === PET ? PET_STYLE_NAMES : STYLE_NAMES;
    styleRow.classList.toggle('three', styleNames[part].length > 4);
    styleRow.replaceChildren(
      ...styleNames[part].map((name, s) => {
        const b = h('button', { class: 'style-btn', type: 'button', 'aria-label': name, title: name, 'aria-pressed': String(current.style === s) });
        b.append(preview(part, s));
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
      if (who !== PET) o.ears = { style: r(4) }; // the pet stays a dog or a cat
      o.tunic = { style: r(4), color: r(6) };
      o.shoes = { style: r(4), color: r(6) };
      o.extra = { style: r(6), color: r(6) };
    });
    sfx.bonus();
  });

  /** Changes since the last Save: kept for Day 1 only. */
  function saveDraft() {
    save(DRAFT_OUTFITS_KEY, elves);
    save(DRAFT_NAMES_KEY, names);
  }

  // Save: the other games switch to these elves and names, and the picture
  // goes in the gallery.
  savePic.addEventListener('click', async () => {
    savePic.disabled = true;
    save(OUTFITS_KEY, elves);
    save(NAMES_KEY, names);
    remove(DRAFT_OUTFITS_KEY);
    remove(DRAFT_NAMES_KEY);
    const ok = await exportPicture();
    savePic.disabled = false;
    sfx.win();
    toast(ok ? 'Saved! Your elves will turn up in the other games.' : 'Saved! Your elves will turn up in the other games. (The picture could not be saved on this computer.)');
    ctx.complete();
  });

  async function exportPicture(): Promise<boolean> {
    try {
      // The picture without the gold spot, blown up with hard edges, and the names in the pixel font.
      const keep = who;
      who = -1;
      drawScene();
      const scale = 2;
      const out = blowUp(art, PX * scale);
      who = keep;
      drawScene();
      const o = out.getContext('2d')!;
      o.font = `${22 * scale}px "Press Start 2P", monospace`;
      o.textAlign = 'center';
      o.fillStyle = '#2b2218';
      names.forEach((n, i) => o.fillText(n, centreX(i) * scale, 604 * scale));
      return await addToGallery(ctx.day, 'Elf Family', out);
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
