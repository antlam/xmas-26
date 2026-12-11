// Pixel pictures for the spelling words: 11 x 11 grids, one character per pixel.

const PAL: Record<string, string> = {
  r: '#c3402e', // red
  g: '#3f7a4f', // pine
  l: '#6f9a63', // leaf
  y: '#edc76a', // gold
  w: '#f6eedd', // cream
  k: '#2b2218', // ink
  b: '#8f5a2f', // gingerbread
  p: '#f3c9c0', // pink
  s: '#f1c7a5', // skin
  c: '#9fd3e6', // ice
  G: '#8a8478', // grey
};

const ART: Record<string, string[]> = {
  TREE: [
    '.....y.....',
    '....yyy....',
    '.....g.....',
    '....ggg....',
    '...ggrgg...',
    '...ggggg...',
    '..ggyggrg..',
    '..ggggggg..',
    '.grggggygg.',
    'ggggggggggg',
    '....bbb....',
  ],
  STAR: [
    '.....y.....',
    '.....y.....',
    '....yyy....',
    'yyyyyyyyyyy',
    '.yyyyyyyyy.',
    '..yyyyyyy..',
    '...yyyyy...',
    '..yyy.yyy..',
    '..yy...yy..',
    '.yy.....yy.',
    '...........',
  ],
  BELL: [
    '.....k.....',
    '....yyy....',
    '...yyyyy...',
    '...ywyyy...',
    '..ywyyyyy..',
    '..yyyyyyy..',
    '..yyyyyyy..',
    '.yyyyyyyyy.',
    'yyyyyyyyyyy',
    '....rrr....',
    '.....r.....',
  ],
  SNOW: [
    '.....c.....',
    '..c..c..c..',
    '...c.c.c...',
    '....ccc....',
    '.c..ccc..c.',
    'ccccccccccc',
    '.c..ccc..c.',
    '....ccc....',
    '...c.c.c...',
    '..c..c..c..',
    '.....c.....',
  ],
  GIFT: [
    '...rr.rr...',
    '..r..r..r..',
    '...rrrrr...',
    'ggggrrrgggg',
    'ggggrrrgggg',
    'rrrrrrrrrrr',
    'ggggrrrgggg',
    'ggggrrrgggg',
    'ggggrrrgggg',
    'ggggrrrgggg',
    '...........',
  ],
  HAT: [
    '.........w.',
    '........www',
    '......rrrw.',
    '.....rrrr..',
    '....rrrrr..',
    '...rrrrrr..',
    '..rrrrrrrr.',
    '.rrrrrrrrr.',
    'wwwwwwwwwww',
    'wwwwwwwwwww',
    '...........',
  ],
  ELF: [
    '.....g.....',
    '....ggg....',
    '...ggggg...',
    '..wwwwwww..',
    's.sssssss.s',
    'sssksssksss',
    '.sssssssss.',
    '..sskkkss..',
    '...sssss...',
    '..ggrrrgg..',
    '.ggggggggg.',
  ],
  SOCK: [
    '..wwwww....',
    '..wwwww....',
    '..rrrrr....',
    '..rrrrr....',
    '..rrwrr....',
    '..rrrrr....',
    '..rrrrrr...',
    '..rrrrrrrr.',
    '..rrrrrrrrr',
    '...rrrrrrr.',
    '...........',
  ],
  SLED: [
    '...........',
    '...........',
    '...........',
    '..rrrrrrr..',
    '.rrrrrrrrr.',
    '.rrrrrrrrr.',
    '..k.....k..',
    '..k.....k.k',
    'kkkkkkkkkk.',
    '...........',
    '...........',
  ],
  MOON: [
    '...wwwww...',
    '..wwwwwww..',
    '.wwwwwwwww.',
    'wwwwwwwGGww',
    'wwwwwwwGGww',
    'wwGwwwwwwww',
    'wwwwwwwwwww',
    '.wwwwwGwww.',
    '..wwwwwww..',
    '...wwwww...',
    '...........',
  ],
  CANDY: [
    '....rwrw...',
    '...wr..rw..',
    '..rw....wr.',
    '..wr....rw.',
    '........wr.',
    '........rw.',
    '........wr.',
    '........rw.',
    '........wr.',
    '........rw.',
    '...........',
  ],
  SANTA: [
    '...rrrrr...',
    '..rrrrrrrw.',
    '.wwwwwwwww.',
    '.sssssssss.',
    '.sskssskss.',
    '.ssssrssss.',
    'wwwwwwwwwww',
    'wwwwkkkwwww',
    '.wwwwwwwww.',
    '..wwwwwww..',
    '....www....',
  ],
  COOKIE: [
    '....bbb....',
    '...bbbbb...',
    '...bkbkb...',
    '...bbbbb...',
    '.bbbbbbbbb.',
    'bb.bbwbb.bb',
    '...bbbbb...',
    '...bbwbb...',
    '...bb.bb...',
    '..bbb.bbb..',
    '...........',
  ],
  ANGEL: [
    '...yyyyy...',
    '....sss....',
    '....sss....',
    'cc..www..cc',
    'ccc.www.ccc',
    'cccwwwwwccc',
    '.cwwwwwwwc.',
    '..wwwwwww..',
    '..wwwwwww..',
    '.wwwwwwwww.',
    '...........',
  ],
  WREATH: [
    '...ggggg...',
    '..ggrgggg..',
    '.gg.....gg.',
    'gg.......gg',
    'gr.......gg',
    'gg.......rg',
    'gg.......gg',
    '.gg.....gg.',
    '..ggggrgg..',
    '....rrr....',
    '...r.r.r...',
  ],
};

export const hasPicture = (word: string) => word in ART;

/** A tiny canvas (one canvas pixel per art pixel); scale it up with CSS. */
export function picture(word: string): HTMLCanvasElement {
  const rows = ART[word] ?? ART.GIFT;
  const c = document.createElement('canvas');
  c.width = rows[0].length;
  c.height = rows.length;
  const g = c.getContext('2d')!;
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const col = PAL[ch];
      if (!col) return;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }),
  );
  return c;
}
