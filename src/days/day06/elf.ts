// The elves and the pet as small outlined pixel sprites (chibi style: big head,
// two-pixel eyes, a dark one-pixel outline). Each is 16 x 26 art pixels; the
// outline is added around whatever is painted, so parts just paint colour.
import { Sprite } from '../../lib/flat';

export interface Outfit {
  hat: { style: number; color: number };
  ears: { style: number };
  tunic: { style: number; color: number };
  shoes: { style: number; color: number };
  /** Something to hold (the pet's sits beside them). Style 0 is nothing. */
  extra: { style: number; color: number };
}

export const SPRITE_W = 16;
export const SPRITE_H = 26;

export const COLORS = ['#d23a32', '#5fa35a', '#f2c94c', '#2f6b45', '#f4a7c0', '#fbf3e4'];
export const COLOR_NAMES = ['Red', 'Green', 'Yellow', 'Pine', 'Pink', 'Cream'];
export const STYLE_NAMES = {
  hat: ['Pointy hat', 'Floppy hat', 'Bobble hat', 'Holly crown'],
  ears: ['Pointy ears', 'Super long ears', 'Droopy ears', 'Tiny ears'],
  tunic: ['Zigzag tunic', 'Belt and trim', 'Cozy sweater', 'Bell collar'],
  shoes: ['Curly shoes', 'Boots', 'Jingle shoes', 'Slippers'],
  extra: ['Nothing', 'Candy cane', 'Present', 'Balloon', 'Hot cocoa', 'Teddy bear'],
};
export const PET_STYLE_NAMES = {
  hat: STYLE_NAMES.hat,
  ears: ['Puppy', 'Spotty dog', 'Orange cat', 'Grey cat'],
  tunic: ['Stripy sweater', 'Zigzag sweater', 'Cozy coat', 'Snowflake sweater'],
  shoes: ['Bell collar', 'Bow tie', 'Scarf', 'Jingle collar'],
  extra: STYLE_NAMES.extra,
};

const OUT = '#2b1d1d';
const INK = '#2b1d1d';
const CREAM = '#fbf3e4';
const GOLD = '#f2c94c';
const LEAF = '#3f7a4f';
const BERRY = '#d23a32';
const CHEEK = '#f4a7a3';
const MOUTH = '#a3362c';
const SKINS = ['#f6cfae', '#e3ae86', '#f9dcc4'];
const HAIR = ['#3d3a3c']; // everyone's hair: dark grey, almost black (a touch lighter than the outline)
/** Who has long hair, by place in the family (the first and the kid). */
const LONG_HAIR = new Set([0, 2]);

const light = (c: string) => c === CREAM || c === GOLD || c === '#f4a7c0';
const contrast = (c: string) => (light(c) ? BERRY : CREAM);

/** A hat whose brim sits on the head's top row `top`. */
function hat(s: Sprite, style: number, c: string, top: number) {
  const d = contrast(c);
  switch (style) {
    case 1: // floppy, with a bell on the end
      s.rect(5, top - 3, 6, 1, c);
      s.rect(4, top - 2, 8, 2, c);
      s.rect(9, top - 4, 3, 1, c);
      s.set(12, top - 3, c);
      s.set(13, top - 2, c);
      s.set(13, top - 1, c);
      s.rect(3, top, 10, 1, CREAM);
      s.set(13, top, GOLD);
      break;
    case 2: // bobble
      s.rect(7, top - 5, 2, 2, CREAM);
      s.rect(5, top - 3, 6, 1, c);
      s.rect(4, top - 2, 8, 1, d);
      s.rect(4, top - 1, 8, 1, c);
      s.rect(3, top, 10, 1, d);
      break;
    case 3: // holly crown
      s.rect(4, top, 8, 1, c);
      s.pair(4, top - 1, LEAF);
      s.pair(5, top - 2, LEAF);
      s.rect(7, top - 2, 2, 2, BERRY);
      break;
    default: // pointy, leaning over with a pompom
      s.rect(4, top - 1, 8, 1, c);
      s.rect(5, top - 2, 7, 1, c);
      s.rect(6, top - 3, 6, 1, c);
      s.rect(8, top - 4, 4, 1, c);
      s.rect(10, top - 5, 3, 1, c);
      s.rect(13, top - 5, 2, 2, CREAM);
      s.rect(3, top, 10, 1, d);
  }
}

function head(s: Sprite, i: number, top: number) {
  const skin = SKINS[i % SKINS.length];
  const hair = HAIR[i % HAIR.length];
  s.rect(3, top, 10, 8, skin);
  [[3, top], [12, top], [3, top + 7], [12, top + 7]].forEach(([x, y]) => s.clear(x, y));
  s.rect(4, top, 8, 1, hair);
  s.rect(3, top + 1, 10, 1, hair);
  s.pair(3, top + 2, hair);
  if (LONG_HAIR.has(i)) {
    // Down the sides of the face and over the shoulders.
    for (let y = top + 3; y <= top + 10; y++) s.pair(3, y, hair);
    for (let y = top + 8; y <= top + 10; y++) s.pair(2, y, hair);
  }
  s.pair(5, top + 3, INK);
  s.pair(5, top + 4, INK);
  s.pair(4, top + 5, CHEEK);
  s.rect(7, top + 6, 2, 1, MOUTH);
}

function ears(s: Sprite, style: number, skin: string, top: number) {
  const px: [number, number][] =
    style === 1
      ? [[2, 4], [2, 3], [1, 2], [1, 1], [1, 0]]
      : style === 2
        ? [[2, 3], [2, 4], [1, 4], [1, 5], [1, 6]]
        : style === 3
          ? [[2, 4]]
          : [[2, 4], [2, 3], [1, 2]];
  px.forEach(([x, y]) => s.pair(x, top + y, skin));
}

/** The body: grown-ups' tunics run rows 14-20; the kid's is shorter, rows 17-21. */
function tunic(s: Sprite, style: number, c: string, skin: string, kid: boolean) {
  const d = contrast(c);
  const top = kid ? 17 : 14;
  const hands = kid ? 19 : 18; // hands, and the belt row
  const bottom = kid ? 21 : 20;
  s.rect(5, top, 6, bottom - top + 1, c);
  s.rect(4, bottom - 1, 8, 2, c);
  s.rect(4, top, 1, hands - top, c);
  s.rect(11, top, 1, hands - top, c);
  s.pair(4, hands, skin);
  switch (style) {
    case 1: // belt, buckle and white trim, like Santa
      s.rect(5, hands, 6, 1, INK);
      s.rect(7, hands, 2, 1, GOLD);
      s.rect(4, bottom, 8, 1, CREAM);
      s.pair(4, hands - 1, CREAM);
      s.rect(7, top, 2, hands - top, CREAM);
      break;
    case 2: // cozy sweater stripes
      if (!kid) s.rect(4, top + 2, 8, 1, d);
      s.rect(5, hands, 6, 1, d);
      s.rect(6, top, 4, 1, d);
      break;
    case 3: // bell collar
      s.rect(5, top, 6, 1, CREAM);
      s.pair(6, top + 1, CREAM);
      s.rect(7, top + 2, 2, 1, GOLD);
      break;
    default: // zigzag hem
      [4, 6, 8, 10].forEach((x) => s.set(x, bottom, d));
      s.rect(6, top, 4, 1, d);
  }
}

function legs(s: Sprite, tunicColor: string, kid: boolean) {
  const stripe = light(tunicColor) ? BERRY : CREAM;
  if (kid) {
    // Short legs: just stripy socks above the shoes.
    s.pair(5, 22, stripe);
    s.pair(6, 22, stripe);
    return;
  }
  s.pair(5, 21, stripe);
  s.pair(6, 21, stripe);
  s.pair(5, 22, INK);
  s.pair(6, 22, INK);
}

function shoes(s: Sprite, style: number, c: string) {
  switch (style) {
    case 1: // boots with a cuff
      s.pair(5, 22, CREAM);
      s.pair(6, 22, CREAM);
      s.pair(5, 23, c);
      s.pair(6, 23, c);
      [4, 5, 6].forEach((x) => s.pair(x, 24, c));
      break;
    case 2: // jingle shoes
      [3, 4, 5, 6].forEach((x) => s.pair(x, 24, c));
      s.pair(5, 23, c);
      s.pair(6, 23, c);
      s.pair(3, 23, GOLD);
      break;
    case 3: // slippers with a pompom
      [3, 4, 5, 6].forEach((x) => s.pair(x, 24, c));
      s.pair(5, 23, c);
      s.pair(6, 23, c);
      s.pair(4, 23, CREAM);
      break;
    default: // curly toes
      [2, 3, 4, 5, 6].forEach((x) => s.pair(x, 24, c));
      s.pair(5, 23, c);
      s.pair(6, 23, c);
      s.pair(2, 23, c);
      s.pair(1, 22, CREAM);
  }
}

const BEAR = '#a8693c';
const COCOA = '#6b4226';
const STRING = '#7a6a5a';

/**
 * An accessory, three pixels wide. (x, y) is where it's held: its left column,
 * and the row of the hand. The colour picks the cane stripes, the wrapping,
 * the balloon, the mug or the bear's bow.
 */
function accessory(s: Sprite, style: number, c: string, x: number, y: number) {
  switch (style) {
    case 1: // candy cane, hook at the top
      for (let r = y - 2; r <= y + 2; r++) s.set(x, r, r % 2 ? c : CREAM);
      s.set(x + 1, y - 3, c);
      s.set(x + 2, y - 2, CREAM);
      s.set(x + 2, y - 1, c);
      break;
    case 2: // present with a ribbon and a bow
      s.rect(x, y - 1, 3, 3, c);
      s.rect(x + 1, y - 1, 1, 3, light(c) ? BERRY : GOLD);
      s.rect(x, y, 3, 1, light(c) ? BERRY : GOLD);
      s.set(x, y - 2, GOLD);
      s.set(x + 2, y - 2, GOLD);
      break;
    case 3: // balloon on a string
      s.rect(x, y - 7, 3, 3, c);
      s.set(x + 1, y - 8, c);
      s.set(x + 1, y - 4, c);
      s.set(x, y - 7, CREAM);
      s.set(x + 1, y - 3, STRING);
      s.set(x, y - 2, STRING);
      s.set(x, y - 1, STRING);
      break;
    case 4: // hot cocoa with a marshmallow
      s.rect(x, y - 1, 2, 3, c);
      s.rect(x, y - 1, 2, 1, COCOA);
      s.set(x + 1, y - 2, CREAM);
      s.set(x + 2, y, c);
      break;
    case 5: // teddy bear with a bow
      s.set(x, y - 3, BEAR);
      s.set(x + 2, y - 3, BEAR);
      s.rect(x, y - 2, 3, 2, BEAR);
      s.set(x + 1, y - 2, INK);
      s.rect(x, y, 3, 2, BEAR);
      s.set(x + 1, y, c);
      s.set(x, y + 2, BEAR);
      s.set(x + 2, y + 2, BEAR);
      break;
  }
}

/** A kid elf is three rows shorter: same head, smaller body and legs. */
export function drawElf(i: number, o: Outfit, kid = false): Sprite {
  const s = new Sprite(SPRITE_W, SPRITE_H);
  const skin = SKINS[i % SKINS.length];
  const top = kid ? 9 : 6;
  ears(s, o.ears.style, skin, top);
  head(s, i, top);
  tunic(s, o.tunic.style, COLORS[o.tunic.color], skin, kid);
  legs(s, COLORS[o.tunic.color], kid);
  shoes(s, o.shoes.style, COLORS[o.shoes.color]);
  hat(s, o.hat.style, COLORS[o.hat.color], top);
  // Held in their right hand (on our right).
  accessory(s, o.extra.style, COLORS[o.extra.color], 12, kid ? 19 : 18);
  s.outline(OUT);
  return s;
}

// ---------- The family pet: a dog or a cat, sitting ----------
// Outfit parts mean: hat = hat, ears = which animal, tunic = sweater, shoes = collar.

interface Animal {
  fur: string;
  dark: string;
  cat: boolean;
  spots?: boolean;
}
const ANIMALS: Animal[] = [
  { fur: '#c98b52', dark: '#6b4226', cat: false },
  { fur: '#fbf3e4', dark: '#3a2a22', cat: false, spots: true },
  { fur: '#e8873c', dark: '#b05a26', cat: true },
  { fur: '#9a948a', dark: '#5e5a52', cat: true },
];
export const isCat = (style: number) => ANIMALS[style % 4].cat;

function petHead(s: Sprite, a: Animal) {
  const top = 11;
  if (a.cat) {
    // Tall ears out at the sides, so they still show under a hat.
    s.pair(3, top - 3, a.fur);
    s.pair(3, top - 2, a.fur);
    s.pair(3, top - 1, a.fur);
    s.pair(4, top - 1, a.fur);
    s.pair(3, top, a.fur);
  }
  s.rect(4, top, 8, 7, a.fur);
  [[4, top], [11, top], [4, top + 6], [11, top + 6]].forEach(([x, y]) => s.clear(x, y));
  if (!a.cat) [1, 2, 3, 4].forEach((y) => s.pair(3, top + y, a.dark));
  if (a.spots) s.rect(9, top + 1, 2, 2, a.dark);
  s.pair(6, top + 2, INK);
  s.pair(6, top + 3, INK);
  if (a.cat) {
    s.rect(7, top + 4, 2, 1, '#e88a9a');
    s.rect(7, top + 5, 2, 1, INK);
  } else {
    s.rect(6, top + 4, 4, 2, CREAM);
    s.rect(7, top + 4, 2, 1, INK);
  }
}

function petBody(s: Sprite, a: Animal) {
  if (a.cat) [[12, 23], [13, 22], [13, 21], [13, 20], [12, 19]].forEach(([x, y]) => s.set(x, y, a.fur));
  else [[12, 21], [13, 20], [13, 19]].forEach(([x, y]) => s.set(x, y, a.fur));
  s.rect(4, 18, 8, 6, a.fur);
  s.rect(5, 24, 2, 1, a.fur);
  s.rect(9, 24, 2, 1, a.fur);
  if (a.spots) {
    s.rect(5, 21, 2, 2, a.dark);
    s.set(10, 23, a.dark);
  }
}

function petSweater(s: Sprite, style: number, c: string) {
  const d = contrast(c);
  s.rect(4, 18, 8, 4, c);
  switch (style) {
    case 1:
      for (let x = 4; x < 12; x++) s.set(x, x % 2 ? 19 : 20, d);
      break;
    case 2:
      s.rect(4, 18, 8, 1, CREAM);
      s.set(7, 19, GOLD);
      s.set(7, 21, GOLD);
      break;
    case 3:
      [[6, 19], [9, 19], [7, 20], [8, 20], [6, 21], [9, 21]].forEach(([x, y]) => s.set(x, y, d));
      break;
    default:
      s.rect(4, 19, 8, 1, d);
      s.rect(4, 21, 8, 1, d);
  }
}

function petCollar(s: Sprite, style: number, c: string) {
  switch (style) {
    case 1: // bow tie
      s.rect(6, 18, 4, 1, c);
      s.pair(6, 19, c);
      break;
    case 2: // scarf
      s.rect(4, 18, 8, 1, c);
      s.rect(9, 19, 1, 2, c);
      s.set(10, 20, c);
      break;
    case 3: // jingle collar
      s.rect(5, 18, 6, 1, c);
      s.pair(5, 19, GOLD);
      s.pair(7, 19, GOLD);
      break;
    default: // bell collar
      s.rect(5, 18, 6, 1, c);
      s.rect(7, 19, 2, 1, GOLD);
  }
}

export function drawPet(o: Outfit): Sprite {
  const s = new Sprite(SPRITE_W, SPRITE_H);
  const a = ANIMALS[o.ears.style % 4];
  petBody(s, a);
  petSweater(s, o.tunic.style, COLORS[o.tunic.color]);
  petHead(s, a);
  petCollar(s, o.shoes.style, COLORS[o.shoes.color]);
  hat(s, o.hat.style, COLORS[o.hat.color], 11);
  // Sitting beside them on the snow.
  accessory(s, o.extra.style, COLORS[o.extra.color], 1, 22);
  s.outline(OUT);
  return s;
}
