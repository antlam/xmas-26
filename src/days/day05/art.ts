import { pixelArt, type Painter } from '../../engine/sprites';

// Pixel placeholders in the card palette. Kid drawings replace these
// (see src/data/assets.json); draw characters facing right.
const P = {
  r: '#c3402e', R: '#9e2f20', w: '#f6eedd', s: '#f1c7a5', e: '#2b2218', g: '#9cbf8a', G: '#6f9a63',
  y: '#edc76a', k: '#2b2218', o: '#e88a3a', b: '#8a5a35', c: '#d6a874', d: '#a8703c', p: '#16301f',
};

export const heroArt = pixelArt(
  [
    '...rrr..',
    '..rrrrrw',
    '..ssss..',
    '..sese..',
    '..ssss..',
    '.gggggg.',
    '.yyyygy.',
    'syyyyyys',
    '.yyyyyy.',
    '..k..k..',
    '..k..k..',
    '.kk..kk.',
  ],
  P,
);

export const snowmanArt = pixelArt(
  [
    '..kkkk..',
    '.kkkkkk.',
    '..wwww..',
    '.wewwew.',
    '.wwwwoo.',
    '..wwww..',
    '.rrrrrr.',
    '.wwwwrw.',
    'wwwkwwww',
    'wwwwwwww',
    'wwwkwwww',
    '.wwwwww.',
  ],
  P,
);

export const presentsArt = pixelArt(
  ['...yy...', '..yryr..', '.rrryrrr', '.rrryrrr', '.rrryrrr', 'yyyyyyyy', 'gggyGggg', 'gggyGggg', 'yyyyyyyy', 'gggyGggg'],
  P,
);

export const fenceArt = pixelArt(
  ['.ww..rw..ww.', 'w..rw..wr..r', 'r..w...r...w', 'w..r...w...r', 'cccccccccccc', 'r..w...r...w', 'w..r...w...r'],
  P,
);

export const cookieArt = pixelArt(['.cccc.', 'cdccdc', 'cccccc', 'ccdccc', 'cccccd', '.cccc.'], P);

export const santaHouseArt = pixelArt(
  [
    '......................kk..',
    '.....wwwwwwwwwwwwwww..kk..',
    '....wwwwwwwwwwwwwwwwwwkk..',
    '...wwwwwwwwwwwwwwwwwwwwww.',
    '..wwwwwwwwwwwwwwwwwwwwwwww',
    '..rrrrrrrrrrrrrrrrrrrrrrr.',
    '..rryyrrrrrrrrrrrrrryyrrr.',
    '..rryyrrrrrrrrrrrrrryyrrr.',
    '..rrrrrrrrrpppprrrrrrrrrr.',
    '..rrrrrrrrrpppprrrrrrrrrr.',
    '..rryyrrrrrppyprrrrryyrrr.',
    '..rryyrrrrrpppprrrrryyrrr.',
    '..rrrrrrrrrpppprrrrrrrrrr.',
    'wwwwwwwwwwwwwwwwwwwwwwwwww',
  ],
  P,
);

export const snowballArt: Painter = (g, w, h) => {
  g.fillStyle = '#f6eedd';
  g.beginPath();
  g.arc(w / 2, h / 2, w / 2 - 0.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#d9cfb8';
  g.fillRect(Math.round(w * 0.55), Math.round(h * 0.6), 3, 2);
  g.fillRect(Math.round(w * 0.25), Math.round(h * 0.3), 2, 2);
};

export const iceArt: Painter = (g, w, h) => {
  g.fillStyle = '#b9e2ee';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffffff';
  for (let x = 2; x < w; x += 7) g.fillRect(x, 1, 3, 1);
};
