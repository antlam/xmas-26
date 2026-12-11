// The snowman's pieces as flat pixel art: one character per art pixel.
// W snow, s soft shade, k black, o/O carrot, b stick, r/w scarf, R hat band.

export const PX = 16; // one art pixel = 16 design pixels

export const PAL: Record<string, string> = {
  W: '#ffffff',
  s: '#dfeaf2',
  k: '#1c1c22',
  O: '#f08a24',
  o: '#f7a94e',
  b: '#7a4a26',
  r: '#d23a32',
  w: '#fbe9e4',
  R: '#c3302a',
};

export interface Piece {
  id: string;
  label: string;
  rows: string[];
  /** Top-left of the piece on the snowman, in art pixels. */
  at: [number, number];
  z: number;
  /** Centre in the tray, in design pixels. */
  tray: [number, number];
}

const BUTTON = ['...', '.k.', '...'];
const ARM = ['b.b..', '.bb..', '..b..', '...bb', '....b'];
const mirror = (rows: string[]) => rows.map((r) => [...r].reverse().join(''));

export const PIECES: Piece[] = [
  {
    id: 'bottom',
    label: 'big snowball',
    at: [50, 23],
    z: 1,
    tray: [112, 100],
    rows: [
      '...WWWWW...',
      '.WWWWWWWWW.',
      '.WWWWWWWWW.',
      'WWWWWWWWWWW',
      'WWWWWWWWWWW',
      'WWWWWWWWWWW',
      'WWWWWWWWWWW',
      '.WWWWWWWWW.',
      '.sWWWWWWWs.',
      '...sssss...',
    ],
  },
  {
    id: 'middle',
    label: 'middle snowball',
    at: [51, 16],
    z: 2,
    tray: [304, 100],
    rows: ['..WWWWW..', '.WWWWWWW.', 'WWWWWWWWW', 'WWWWWWWWW', 'WWWWWWWWW', 'WWWWWWWWW', '.WWWWWWW.', '..sssss..'],
  },
  {
    id: 'head',
    label: 'head',
    at: [52, 11],
    z: 3,
    tray: [496, 100],
    rows: ['.WWWWW.', 'WWWWWWW', 'WWkWkWW', 'WWWWWWW', 'WWWWWWW', '.sssss.'],
  },
  {
    id: 'hat',
    label: 'top hat',
    at: [52, 7],
    z: 7,
    tray: [112, 262],
    rows: ['.kkkkk.', '.kkkkk.', '.kkkkk.', '.RRRRR.', 'kkkkkkk'],
  },
  {
    id: 'scarf',
    label: 'scarf',
    at: [52, 16],
    z: 5,
    tray: [304, 262],
    rows: ['rrrrrrr', 'rwrwrwr', '....rr.', '....rw.'],
  },
  {
    id: 'carrot',
    label: 'carrot nose',
    at: [55, 13],
    z: 6,
    tray: [496, 262],
    rows: ['......', 'OOOOo.', '......'],
  },
  { id: 'armL', label: 'left stick arm', at: [46, 14], z: 0, tray: [112, 412], rows: ARM },
  { id: 'armR', label: 'right stick arm', at: [60, 14], z: 0, tray: [304, 412], rows: mirror(ARM) },
  { id: 'button1', label: 'button', at: [54, 18], z: 4, tray: [496, 412], rows: BUTTON },
  { id: 'button2', label: 'button', at: [54, 20], z: 4, tray: [208, 556], rows: BUTTON },
  { id: 'button3', label: 'button', at: [54, 25], z: 4, tray: [400, 556], rows: BUTTON },
];

/** The snowglobe, in art pixels: the glass circle and the snow floor inside it. */
export const GLOBE = { cx: 55.5, cy: 20, r: 17, floor: 33 };
/** Where the tray is, in art pixels. */
export const TRAY = { x: 1, y: 1, w: 35, h: 40 };
