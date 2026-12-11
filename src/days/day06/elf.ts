// Elf parts as SVG markup in a 240 x 470 box (centre x = 120, feet at ~460).

export interface Outfit {
  hat: { style: number; color: number };
  ears: { style: number };
  tunic: { style: number; color: number };
  shoes: { style: number; color: number };
}

export const COLORS = ['#c3402e', '#6f9a63', '#edc76a', '#3f7a4f', '#f3c9c0', '#f6eedd'];
export const COLOR_NAMES = ['Red', 'Green', 'Yellow', 'Pine', 'Pink', 'Cream'];
export const STYLE_NAMES = {
  hat: ['Pointy hat', 'Floppy hat', 'Bobble hat', 'Holly crown'],
  ears: ['Pointy ears', 'Super long ears', 'Droopy ears', 'Tiny ears'],
  tunic: ['Zigzag tunic', 'Button tunic', 'Cozy sweater', 'Bell collar'],
  shoes: ['Curly shoes', 'Boots', 'Jingle shoes', 'Slippers'],
};

const SKINS = ['#f1c7a5', '#e0ac85', '#f6d3b8'];
const HAIR = ['#5a3a22', '#2b2218', '#c98b52'];
const CREAM = '#f6eedd';
const INK = '#2b2218';
const LINE = `stroke="${INK}" stroke-opacity="0.35" stroke-width="3" stroke-linejoin="round"`;

export const skin = (i: number) => SKINS[i % SKINS.length];
const contrast = (c: string) => (c === CREAM || c === '#edc76a' || c === '#f3c9c0' ? '#c3402e' : CREAM);

export function hat(style: number, color: string): string {
  const c2 = contrast(color);
  switch (style) {
    case 1:
      return `<path d="M58 118 C64 30 176 26 182 118 Z" fill="${color}" ${LINE}/>
        <path d="M150 44 C210 30 236 70 222 134" fill="none" stroke="${color}" stroke-width="24" stroke-linecap="round"/>
        <circle cx="222" cy="142" r="13" fill="#edc76a" ${LINE}/><path d="M216 146 h12" stroke="${INK}" stroke-width="2"/>
        <rect x="52" y="104" width="136" height="24" rx="12" fill="${CREAM}" ${LINE}/>`;
    case 2:
      return `<path d="M58 120 A62 60 0 0 1 182 120 Z" fill="${color}" ${LINE}/>
        <path d="M66 100 l10 -8 l10 8 l10 -8 l10 8 l10 -8 l10 8 l10 -8 l10 8 l10 -8 l10 8 l10 -8 l10 8" fill="none" stroke="${c2}" stroke-width="4"/>
        <rect x="54" y="108" width="132" height="22" rx="11" fill="${c2}" ${LINE}/>
        <circle cx="120" cy="56" r="20" fill="${CREAM}" ${LINE}/>`;
    case 3:
      return `<rect x="58" y="98" width="124" height="22" rx="11" fill="${color}" ${LINE}/>
        <g fill="#6f9a63" ${LINE}>
          <path d="M96 100 q-30 -20 -10 -44 q4 22 26 30 z"/><path d="M144 100 q30 -20 10 -44 q-4 22 -26 30 z"/>
          <path d="M120 98 q-16 -30 0 -54 q16 24 0 54 z"/></g>
        <g fill="#c3402e"><circle cx="110" cy="92" r="9"/><circle cx="130" cy="92" r="9"/><circle cx="120" cy="80" r="9"/></g>`;
    default:
      return `<path d="M58 118 L182 118 L156 30 Q150 8 172 8 Q150 20 120 60 Z" fill="${color}" ${LINE}/>
        <circle cx="174" cy="8" r="15" fill="${CREAM}" ${LINE}/>
        <rect x="50" y="102" width="140" height="26" rx="13" fill="${c2}" ${LINE}/>`;
  }
}

export function ears(style: number, sk: string): string {
  const pair = (d: string) => `<path d="${d}" fill="${sk}" ${LINE}/><path d="${d}" fill="${sk}" ${LINE} transform="translate(240 0) scale(-1 1)"/>`;
  switch (style) {
    case 1:
      return pair('M70 140 L-6 70 L74 178 Z');
    case 2:
      return pair('M68 136 Q10 150 16 214 Q40 190 72 176 Z');
    case 3:
      return pair('M66 142 L44 124 L68 168 Z');
    default:
      return pair('M70 138 L18 92 L72 178 Z');
  }
}

export function face(i: number, faceUrl: string | null): string {
  if (faceUrl)
    return `<clipPath id="face${i}"><circle cx="120" cy="150" r="62"/></clipPath>
      <circle cx="120" cy="150" r="62" fill="${skin(i)}"/>
      <image href="${faceUrl}" x="58" y="88" width="124" height="124" preserveAspectRatio="xMidYMid slice" clip-path="url(#face${i})"/>
      <circle cx="120" cy="150" r="62" fill="none" ${LINE}/>`;
  const hair = HAIR[i % HAIR.length];
  return `<path d="M60 150 Q56 84 120 84 Q184 84 180 150 Q170 112 120 108 Q70 112 60 150 Z" fill="${hair}"/>
    <circle cx="120" cy="152" r="60" fill="${skin(i)}" ${LINE}/>
    <path d="M62 140 Q70 96 120 96 Q170 96 178 140 Q160 116 120 114 Q80 116 62 140 Z" fill="${hair}"/>
    <circle cx="98" cy="150" r="7" fill="${INK}"/><circle cx="142" cy="150" r="7" fill="${INK}"/>
    <circle cx="100" cy="147" r="2.2" fill="#fff"/><circle cx="144" cy="147" r="2.2" fill="#fff"/>
    <ellipse cx="86" cy="172" rx="11" ry="7" fill="#f3a3a0" opacity="0.8"/><ellipse cx="154" cy="172" rx="11" ry="7" fill="#f3a3a0" opacity="0.8"/>
    <path d="M102 180 Q120 198 138 180" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`;
}

export function tunic(style: number, color: string, sk: string): string {
  const c2 = contrast(color);
  const body = `<path d="M74 206 L166 206 L198 362 L42 362 Z" fill="${color}" ${LINE}/>`;
  const arms = `<path d="M78 214 L36 300" stroke="${color}" stroke-width="30" stroke-linecap="round"/>
    <path d="M162 214 L204 300" stroke="${color}" stroke-width="30" stroke-linecap="round"/>
    <circle cx="34" cy="308" r="15" fill="${sk}" ${LINE}/><circle cx="206" cy="308" r="15" fill="${sk}" ${LINE}/>`;
  let deco = '';
  switch (style) {
    case 1:
      deco = `<rect x="52" y="296" width="136" height="18" fill="${INK}"/><rect x="108" y="293" width="24" height="24" rx="3" fill="none" stroke="#edc76a" stroke-width="5"/>
        <g fill="#edc76a" ${LINE}><circle cx="120" cy="236" r="7"/><circle cx="120" cy="266" r="7"/><circle cx="120" cy="340" r="7"/></g>`;
      break;
    case 2:
      deco = `<path d="M60 258 l10 -10 l10 10 l10 -10 l10 10 l10 -10 l10 10 l10 -10 l10 10 l10 -10 l10 10 l10 -10 l10 10 l10 -10" fill="none" stroke="${c2}" stroke-width="5"/>
        <g fill="${c2}"><circle cx="80" cy="284" r="4"/><circle cx="104" cy="284" r="4"/><circle cx="128" cy="284" r="4"/><circle cx="152" cy="284" r="4"/>
        <circle cx="70" cy="320" r="4"/><circle cx="96" cy="320" r="4"/><circle cx="120" cy="320" r="4"/><circle cx="144" cy="320" r="4"/><circle cx="170" cy="320" r="4"/></g>
        <rect x="44" y="344" width="152" height="18" fill="${c2}"/>`;
      break;
    case 3:
      deco = `<path d="M74 206 L96 248 L120 214 L144 248 L166 206 Z" fill="${CREAM}" ${LINE}/>
        <circle cx="120" cy="230" r="11" fill="#edc76a" ${LINE}/><path d="M113 233 h14" stroke="${INK}" stroke-width="2"/>`;
      break;
    default:
      deco = `<path d="M42 362 l20 -24 l20 24 l19 -24 l19 24 l19 -24 l19 24 l19 -24 l19 24 l20 -24 l20 24" fill="${c2}" ${LINE}/>
        <rect x="74" y="200" width="92" height="16" rx="8" fill="${c2}"/>`;
  }
  return arms + body + deco;
}

export function legs(color: string): string {
  const stripe = contrast(color) === CREAM ? CREAM : '#c3402e';
  let s = '';
  for (let y = 362; y < 432; y += 14) s += `<rect x="88" y="${y}" width="26" height="7" fill="${stripe}"/><rect x="126" y="${y}" width="26" height="7" fill="${stripe}"/>`;
  return `<rect x="88" y="358" width="26" height="76" fill="${INK}" opacity="0.85"/><rect x="126" y="358" width="26" height="76" fill="${INK}" opacity="0.85"/>${s}`;
}

export function shoes(style: number, color: string): string {
  const pair = (d: string, extra = '') =>
    `<g><path d="${d}" fill="${color}" ${LINE}/>${extra}</g><g transform="translate(240 0) scale(-1 1)"><path d="${d}" fill="${color}" ${LINE}/>${extra}</g>`;
  switch (style) {
    case 1:
      return pair('M86 400 L116 400 L116 450 Q116 462 104 462 L62 462 Q56 446 86 440 Z', `<rect x="84" y="398" width="34" height="12" rx="5" fill="${CREAM}"/>`);
    case 2:
      return pair('M116 432 L116 462 L60 462 Q40 460 36 438 Q52 446 64 438 Q80 430 116 432 Z', `<circle cx="34" cy="432" r="9" fill="#edc76a" stroke="${INK}" stroke-opacity="0.4" stroke-width="2"/>`);
    case 3:
      return pair('M116 432 L116 462 L62 462 Q44 460 46 446 Q50 432 116 432 Z', `<circle cx="60" cy="440" r="9" fill="${CREAM}"/>`);
    default:
      return pair('M116 432 L116 462 L60 462 Q36 458 30 430 Q34 420 44 426 Q46 440 70 436 Z', `<circle cx="32" cy="424" r="6" fill="${CREAM}"/>`);
  }
}

export function elfSvg(i: number, o: Outfit, faceUrl: string | null): string {
  const sk = skin(i);
  return (
    ears(o.ears.style, sk) +
    legs(COLORS[o.tunic.color]) +
    shoes(o.shoes.style, COLORS[o.shoes.color]) +
    tunic(o.tunic.style, COLORS[o.tunic.color], sk) +
    face(i, faceUrl) +
    hat(o.hat.style, COLORS[o.hat.color])
  );
}

// ---------- The family pet: a dog or a cat, sitting (same 240 x 470 box) ----------
// Outfit parts mean: hat = hat, ears = which animal, tunic = sweater, shoes = collar.

export const PET_STYLE_NAMES = {
  hat: STYLE_NAMES.hat,
  ears: ['Puppy', 'Spotty dog', 'Orange cat', 'Grey cat'],
  tunic: ['Stripy sweater', 'Zigzag sweater', 'Cozy coat', 'Snowflake sweater'],
  shoes: ['Bell collar', 'Bow tie', 'Scarf', 'Jingle collar'],
};

interface Animal {
  fur: string;
  dark: string;
  cat: boolean;
  spots?: boolean;
}
const ANIMALS: Animal[] = [
  { fur: '#c98b52', dark: '#5a3a22', cat: false },
  { fur: '#f6eedd', dark: '#2b2218', cat: false, spots: true },
  { fur: '#e0823c', dark: '#a8572a', cat: true },
  { fur: '#8a8478', dark: '#5e5a52', cat: true },
];
export const isCat = (style: number) => ANIMALS[style % 4].cat;

/** The pet's head, centred at (120, 300). Hats are drawn for a head at (120, 150) r60. */
export function petHead(style: number): string {
  const a = ANIMALS[style % 4];
  const ears = a.cat
    ? `<path d="M76 282 L80 222 L118 258 Z" fill="${a.fur}" ${LINE}/><path d="M164 282 L160 222 L122 258 Z" fill="${a.fur}" ${LINE}/>
       <path d="M86 268 L88 238 L108 258 Z" fill="#f3c9c0"/><path d="M154 268 L152 238 L132 258 Z" fill="#f3c9c0"/>`
    : '';
  const flop = a.cat
    ? ''
    : `<path d="M74 268 Q52 286 60 340 Q78 336 90 300 Z" fill="${a.dark}" ${LINE}/><path d="M166 268 Q188 286 180 340 Q162 336 150 300 Z" fill="${a.dark}" ${LINE}/>`;
  const spots = a.spots ? `<ellipse cx="146" cy="282" rx="16" ry="12" fill="${a.dark}"/>` : '';
  const muzzle = a.cat
    ? `<path d="M113 314 h14 l-7 9 Z" fill="#e88a9a"/>
       <path d="M120 323 q-8 10 -16 4 M120 323 q8 10 16 4" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
       <path d="M84 318 h-30 M84 328 h-28 M156 318 h30 M156 328 h28" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`
    : `<ellipse cx="120" cy="326" rx="30" ry="22" fill="#f6eedd" ${LINE}/>
       <ellipse cx="120" cy="314" rx="13" ry="9" fill="${INK}"/>
       <path d="M120 322 v8 M120 330 q-9 9 -17 3 M120 330 q9 9 17 3" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
       <path d="M112 338 q8 16 16 0 z" fill="#e88a9a"/>`;
  return `${ears}<circle cx="120" cy="300" r="52" fill="${a.fur}" ${LINE}/>${spots}${flop}
    <circle cx="100" cy="294" r="8" fill="${INK}"/><circle cx="140" cy="294" r="8" fill="${INK}"/>
    <circle cx="102" cy="291" r="2.5" fill="#fff"/><circle cx="142" cy="291" r="2.5" fill="#fff"/>${muzzle}`;
}

/** The pet's sitting body, tail and front paws. */
export function petBody(style: number): string {
  const a = ANIMALS[style % 4];
  const tail = a.cat
    ? `<path d="M176 440 Q226 420 206 366 Q198 344 214 330" fill="none" stroke="${a.fur}" stroke-width="18" stroke-linecap="round"/>`
    : `<path d="M178 436 Q214 420 212 388" fill="none" stroke="${a.fur}" stroke-width="18" stroke-linecap="round"/>`;
  const spots = a.spots ? `<ellipse cx="88" cy="400" rx="18" ry="14" fill="${a.dark}"/><ellipse cx="160" cy="420" rx="14" ry="11" fill="${a.dark}"/>` : '';
  return `${tail}<ellipse cx="120" cy="404" rx="68" ry="60" fill="${a.fur}" ${LINE}/>${spots}
    <rect x="92" y="404" width="22" height="54" rx="10" fill="${a.fur}" ${LINE}/><rect x="126" y="404" width="22" height="54" rx="10" fill="${a.fur}" ${LINE}/>
    <ellipse cx="103" cy="458" rx="15" ry="8" fill="${a.fur}" ${LINE}/><ellipse cx="137" cy="458" rx="15" ry="8" fill="${a.fur}" ${LINE}/>`;
}

/** A little sweater over the pet's chest and back. */
export function petSweater(style: number, color: string): string {
  const c2 = contrast(color);
  const base = `<path d="M62 380 Q120 346 178 380 L184 426 Q120 444 56 426 Z" fill="${color}" ${LINE}/>`;
  switch (style) {
    case 1:
      return base + `<path d="M64 404 l12 -10 l12 10 l12 -10 l12 10 l12 -10 l12 10 l12 -10 l12 10 l12 -10 l12 10" fill="none" stroke="${c2}" stroke-width="6"/>`;
    case 2:
      return base + `<path d="M62 380 Q120 346 178 380 L180 392 Q120 362 60 392 Z" fill="${CREAM}"/><g fill="#edc76a"><circle cx="120" cy="398" r="6"/><circle cx="120" cy="420" r="6"/></g>`;
    case 3:
      return base + `<path d="M120 384 v28 M106 398 h28 M110 388 l20 20 M130 388 l-20 20" stroke="${c2}" stroke-width="5" stroke-linecap="round"/>`;
    default:
      return base + `<rect x="58" y="396" width="124" height="10" fill="${c2}"/><rect x="58" y="414" width="124" height="8" fill="${c2}"/>`;
  }
}

/** Something round the pet's neck. */
export function petCollar(style: number, color: string): string {
  switch (style) {
    case 1:
      return `<path d="M120 352 L92 338 L92 366 Z M120 352 L148 338 L148 366 Z" fill="${color}" ${LINE}/><circle cx="120" cy="352" r="8" fill="${color}" ${LINE}/>`;
    case 2:
      return `<path d="M76 344 Q120 370 164 344 L164 362 Q120 386 76 362 Z" fill="${color}" ${LINE}/><path d="M140 366 l10 40 l16 -6 l-12 -38 Z" fill="${color}" ${LINE}/>`;
    case 3:
      return `<path d="M78 346 Q120 368 162 346" fill="none" stroke="${color}" stroke-width="12"/>
        <g fill="#edc76a" ${LINE}><circle cx="96" cy="360" r="8"/><circle cx="120" cy="366" r="8"/><circle cx="144" cy="360" r="8"/></g>`;
    default:
      return `<path d="M78 346 Q120 368 162 346" fill="none" stroke="${color}" stroke-width="12"/>
        <circle cx="120" cy="370" r="11" fill="#edc76a" ${LINE}/><path d="M113 373 h14" stroke="${INK}" stroke-width="2"/>`;
  }
}

/** A hat sized and placed for the pet's head. */
export const petHat = (style: number, color: string) => `<g transform="translate(16 170) scale(0.867)">${hat(style, color)}</g>`;

export function petSvg(o: Outfit): string {
  return (
    petBody(o.ears.style) +
    petSweater(o.tunic.style, COLORS[o.tunic.color]) +
    petHead(o.ears.style) +
    petCollar(o.shoes.style, COLORS[o.shoes.color]) +
    petHat(o.hat.style, COLORS[o.hat.color])
  );
}
