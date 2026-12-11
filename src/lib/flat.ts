// Flat pixel art helpers: everything is drawn one art pixel at a time onto a
// small canvas, which CSS scales up with hard edges. No smoothing, no shading.

/** Pale icy blues for mosaic backgrounds, and near-whites for snowy ground. */
export const ICE = ['#cfe6f3', '#d7ebf6', '#c6e1f0', '#e0f0f9', '#bfdcee', '#d2e8f4'];
export const ICE_LIGHT = ['#e3f1f9', '#eaf5fb', '#dcedf7', '#e7f3fa'];
export const SNOW = ['#ffffff', '#f7fbfe', '#f0f7fc', '#fbfdff'];

/** A small seeded random number generator, so backgrounds look the same every time. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fills a rectangle with square tiles of random colours from a palette. */
export function mosaic(g: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, tile: number, palette: string[], rand = rng()) {
  for (let y = y0; y < y0 + h; y += tile)
    for (let x = x0; x < x0 + w; x += tile) {
      g.fillStyle = palette[Math.floor(rand() * palette.length)];
      g.fillRect(x, y, Math.min(tile, x0 + w - x), Math.min(tile, y0 + h - y));
    }
}

/** Draws a grid of characters: each character is a key into the palette; '.' is empty. */
export function grid(g: CanvasRenderingContext2D, rows: string[], pal: Record<string, string>, ox = 0, oy = 0) {
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const col = pal[ch];
      if (!col) return;
      g.fillStyle = col;
      g.fillRect(ox + x, oy + y, 1, 1);
    }),
  );
}

/** A canvas with a grid drawn on it, sized to the grid. */
export function gridCanvas(rows: string[], pal: Record<string, string>, className = ''): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(...rows.map((r) => r.length));
  c.height = rows.length;
  c.className = `pixel ${className}`.trim();
  grid(c.getContext('2d')!, rows, pal);
  return c;
}

/** Every pixel within radius r of (cx, cy), measured from pixel centres. */
export function disc(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  g.fillStyle = color;
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) g.fillRect(x, y, 1, 1);
}

/**
 * A sprite painted pixel by pixel into a small map, then outlined: every empty
 * pixel that touches a painted one (left, right, up or down) becomes the outline.
 */
export class Sprite {
  readonly px = new Map<string, string>();
  constructor(
    readonly w: number,
    readonly h: number,
  ) {}
  set(x: number, y: number, color: string) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.px.set(`${x},${y}`, color);
  }
  rect(x: number, y: number, w: number, h: number, color: string) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, color);
  }
  clear(x: number, y: number) {
    this.px.delete(`${x},${y}`);
  }
  /** Sets a pixel and its mirror image across the sprite's centre line. */
  pair(x: number, y: number, color: string) {
    this.set(x, y, color);
    this.set(this.w - 1 - x, y, color);
  }
  outline(color: string) {
    const add: [number, number][] = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (this.px.has(`${x},${y}`)) continue;
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => this.px.has(`${x + dx},${y + dy}`))) add.push([x, y]);
      }
    add.forEach(([x, y]) => this.set(x, y, color));
  }
  draw(g: CanvasRenderingContext2D, ox = 0, oy = 0) {
    for (const [k, col] of this.px) {
      const [x, y] = k.split(',').map(Number);
      g.fillStyle = col;
      g.fillRect(ox + x, oy + y, 1, 1);
    }
  }
}
