// The snowman's pieces as flat pixel art: one character per art pixel.
// W snow, s soft shade, k black, o/O carrot, b stick, r/w scarf, R hat band,
// and gold, pinks, wing blue and rainbow colours for the unicorn and fairy pieces.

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
  // Unicorn and fairy colours
  Y: '#f2c94c',
  P: '#f59ac8',
  p: '#f9c9e3',
  c: '#e6f6fd',
  C: '#6fb3db',
  y: '#ffe066',
  g: '#7cc96b',
  l: '#5fa35a',
  v: '#b47de0',
  B: '#6fb6e8',
  N: '#34407e',
  K: '#e0457b',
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
    tray: [72, 60],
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
    tray: [184, 60],
    rows: ['..WWWWW..', '.WWWWWWW.', 'WWWWWWWWW', 'WWWWWWWWW', 'WWWWWWWWW', 'WWWWWWWWW', '.WWWWWWW.', '..sssss..'],
  },
  {
    id: 'head',
    label: 'head',
    at: [52, 11],
    z: 3,
    tray: [296, 60],
    rows: ['.WWWWW.', 'WWWWWWW', 'WWkWkWW', 'WWWWWWW', 'WWWWWWW', '.sssss.'],
  },
  {
    id: 'hat',
    label: 'top hat',
    at: [52, 7],
    z: 7,
    tray: [408, 60],
    rows: ['.kkkkk.', '.kkkkk.', '.kkkkk.', '.RRRRR.', 'kkkkkkk'],
  },
  {
    id: 'scarf',
    label: 'scarf',
    at: [52, 16],
    z: 5,
    tray: [520, 60],
    rows: ['rrrrrrr', 'rwrwrwr', '....rr.', '....rw.'],
  },
  {
    id: 'carrot',
    label: 'carrot nose',
    at: [55, 13],
    z: 7,
    tray: [72, 156],
    rows: ['......', 'OOOOo.', '......'],
  },
  { id: 'armL', label: 'left stick arm', at: [46, 14], z: 0, tray: [184, 156], rows: ARM },
  { id: 'armR', label: 'right stick arm', at: [60, 14], z: 0, tray: [296, 156], rows: mirror(ARM) },
  { id: 'button1', label: 'button', at: [54, 18], z: 4, tray: [408, 156], rows: BUTTON },
  { id: 'button2', label: 'button', at: [54, 20], z: 4, tray: [520, 156], rows: BUTTON },
  { id: 'button3', label: 'button', at: [54, 25], z: 4, tray: [72, 252], rows: BUTTON },
  // Unicorn and fairy extras: optional, for decorating.
  { id: 'horn', label: 'unicorn horn', at: [54, 5], z: 6, tray: [184, 252], rows: ['.Y.', '.P.', 'YYY', 'PYY', 'YYP', 'YYY'] },
  { id: 'tutu', label: 'rainbow dress', at: [49, 21], z: 5, tray: [296, 252], rows: ['..rrrrrrrrr..', '.yyyyyyyyyyy.', 'BBBBBBBBBBBBB', 'v.v.v.v.v.v.v'] },
  { id: 'wings', label: 'fairy wings', at: [43, 13], z: -1, tray: [408, 252], rows: ['.CCCC...............CCCC.', 'CPPppCC...........CCppPPC', 'CPPpppcCC.......CCcpppPPC', 'CPpppcccCC.....CCcccpppPC', '.CPppccccCCC.CCCccccppPC.', '..CCppccccCC.CCccccppCC..', '....CCCCCCcC.CcCCCCCC....', '....CPpccC.....CccpPC....', '....CPpcC.......CcpPC....', '.....CCC.........CCC.....'] },
  { id: 'wand', label: 'magic wand', at: [63, 10], z: 8, tray: [520, 252], rows: ['...Y.', '..YYY', '..wY.', '.w...', 'w....'] },
  { id: 'tiara', label: 'tiara', at: [52, 9], z: 8, tray: [72, 348], rows: ['...P...', 'Y.YYY.Y', 'YYYYYYY'] },
  { id: 'flowers', label: 'flower crown', at: [52, 10], z: 8, tray: [184, 348], rows: ['.PlYlP.', 'lllllll'] },
  { id: 'cape', label: 'starry cape', at: [46, 16], z: -2, tray: [296, 348], rows: ['....NNNNNNNNNNN....', '...NNNNNNNNNNNNN...', '...NNNNNNNNNNNNN...', '..NNNNNNNNNNNNNNN..', '..NYNNNNNNNNNNNYN..', '..NNNNNNNNNNNNNNN..', '.NYNNNNNNNNNNNNNYN.', '.NNNNNNNNNNNNNNNNN.', '.NYNNNNNNNNNNNNNYN.', 'NNNNNNNNNNNNNNNNNNN', 'NNNNNNNNNNNNNNNNNNN', 'NYNNYNNNNNNNNNYNNYN', 'NNNNNNNNNNNNNNNNNNN'] },
  { id: 'sled', label: 'rainbow sled', at: [46, 28], z: 9, tray: [408, 348], rows: ['.................YY.', 'rrrrrrrrrrrrrrrr..Y.', 'yyyyyyyyyyyyyyyy..Y.', 'BBBBBBBBBBBBBBBB.Y..', '..Y.........Y..Y....', 'YYYYYYYYYYYYYYYY....'] },
  { id: 'glasses', label: 'heart glasses', at: [50, 12], z: 6, tray: [520, 348], rows: ['PP.PP.PP.PP', 'PpPPPKPpPPP', '.PPP...PPP.', '..P.....P..'] },
  { id: 'lights', label: 'string of lights', at: [50, 19], z: 6, tray: [72, 444], rows: ['ll.......ll', '.lll...lll.', '.r.ll.ll.P.', '...Y.l.g...', '.....B.....'] },
  { id: 'skirt', label: 'pink fairy skirt', at: [49, 21], z: 5, tray: [184, 444], rows: ['..PPPPPPPPP..', '.ppppppppppp.', 'PPPPPPPPPPPPP', 'p.p.p.p.p.p.p'] },
  { id: 'penguin', label: 'penguin friend', at: [40, 24], z: 3, tray: [296, 444], rows: ['..kkkk..', '.kkkkkk.', '.kWkkWk.', '.kkOOkk.', 'krrrrrrk', 'kWWWWWrk', 'kWWWWWWk', '.kWWWWk.', '.OO..OO.'] },
  { id: 'sparkles1', label: 'rainbow sparkles', at: [41, 6], z: 9, tray: [408, 444], rows: ['..r......', '.rWr...B.', '..r...BWB', '.......B.', '...g.....'] },
  { id: 'sparkles2', label: 'rainbow sparkles', at: [61, 8], z: 9, tray: [520, 444], rows: ['..v......', '.vWv...O.', '..v...OWO', '.......O.', '...P.....'] },
];

/** The snowglobe, in art pixels: the glass circle and the snow floor inside it. */
export const GLOBE = { cx: 55.5, cy: 19.5, r: 19, floor: 33 };
/** Where the tray is, in art pixels. */
export const TRAY = { x: 1, y: 1, w: 35, h: 33 };
/** Once these are out, the snowman can talk. */
export const CORE = ['bottom', 'middle', 'head'];
