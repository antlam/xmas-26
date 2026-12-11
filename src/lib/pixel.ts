// Pixel-art helpers: shrink any picture to a low resolution, snap its colours
// to the card palette, and show it scaled up in hard-edged blocks.

import { loadImage } from './assets';

// Folk card colours plus the shades and skin tones the art uses.
const PALETTE = [
  '#2d5a3a', '#1f4029', '#163020', '#0e2017', '#3f7a4f', '#c3402e', '#9e2f20', '#b9432f', '#e2513b',
  '#f6eedd', '#efe3c8', '#e3d6b8', '#ffffff', '#9cbf8a', '#6f9a63', '#8bb27a', '#edc76a', '#f5d27a',
  '#f3c9c0', '#d6a874', '#b8875a', '#8a5a35', '#5a3a22', '#2b2218', '#e88a3a', '#f1c7a5', '#e0ac85',
  '#f6d3b8', '#c98b52', '#16301f', '#c0604f', '#d9af83', '#d9cfb8', '#b5ad9c', '#8a8478', '#5e5a52', '#3d3a35', '#5f6f7c', '#53626e', '#e8d7b9', '#d6c3a2', '#6e655c', '#5a524b', '#b7bec2', '#a9b0b3', '#c9ced1', '#dfe3e5', '#b65c46', '#8a4a3a', '#b9ad9d', '#a89c8c', '#3d4856', '#333d4a', '#5c524a', '#4c443d', '#2b2a2a', '#c9a878', '#b8956a', '#8e5a48', '#6e4335', '#9ea4a8', '#1f1f1f', '#bfe8ff', '#7fd6f0', '#c9b8ff', '#fff4dc',
].map((hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]);

/**
 * Hard alpha edges, and colours pulled onto the palette when they are close
 * (so a kid's own drawing keeps its colours, just chunkier).
 */
export function snapColors(g: CanvasRenderingContext2D, w: number, h: number, maxDist = 48) {
  let data: ImageData;
  try {
    data = g.getImageData(0, 0, w, h);
  } catch {
    return; // tainted canvas: leave it smooth
  }
  const d = data.data;
  const lim = maxDist * maxDist;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 110) {
      d[i + 3] = 0;
      continue;
    }
    d[i + 3] = 255;
    let best = lim;
    let pick: number[] | null = null;
    for (const p of PALETTE) {
      const dist = (p[0] - d[i]) ** 2 + (p[1] - d[i + 1]) ** 2 + (p[2] - d[i + 2]) ** 2;
      if (dist < best) {
        best = dist;
        pick = p;
      }
    }
    if (pick) [d[i], d[i + 1], d[i + 2]] = pick;
  }
  g.putImageData(data, 0, 0);
}

/**
 * Removes stray single pixels (paper grain): a pixel whose neighbours on 3 or
 * 4 sides agree on another colour takes that colour. 1-pixel lines survive,
 * since only 2 of their neighbours match.
 */
export function despeckle(g: CanvasRenderingContext2D, w: number, h: number, passes = 2) {
  let data: ImageData;
  try {
    data = g.getImageData(0, 0, w, h);
  } catch {
    return;
  }
  const px = new Uint32Array(data.data.buffer);
  for (let pass = 0; pass < passes; pass++) {
    const src = px.slice();
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const n = [src[i - 1], src[i + 1], src[i - w], src[i + w]];
        for (let k = 0; k < 2; k++) {
          const c = n[k];
          if (c === src[i]) continue;
          if (n.filter((v) => v === c).length >= 3) {
            px[i] = c;
            break;
          }
        }
      }
    }
  }
  g.putImageData(data, 0, 0);
}

/**
 * Shrinks a picture in halving steps, so fine texture (paper grain, tiny
 * dots) averages out instead of turning into speckles.
 */
export function shrink(src: CanvasImageSource, sw: number, sh: number, w: number, h: number): HTMLCanvasElement {
  let cur: CanvasImageSource = src;
  let cw = sw;
  let ch = sh;
  while (cw / 2 > w * 1.5 && ch / 2 > h * 1.5) {
    const c = document.createElement('canvas');
    c.width = Math.round(cw / 2);
    c.height = Math.round(ch / 2);
    const g = c.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(cur, 0, 0, c.width, c.height);
    cur = c;
    cw = c.width;
    ch = c.height;
  }
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(w));
  out.height = Math.max(1, Math.round(h));
  const g = out.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(cur, 0, 0, out.width, out.height);
  return out;
}

/** A canvas meant to be shown scaled up with crisp, square pixels. */
export function pixelCanvas(w: number, h: number, className = ''): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  c.className = `pixel ${className}`.trim();
  return c;
}

/** Turns SVG markup into an image at the given size. */
export function svgToImage(markup: string, w: number, h: number): Promise<HTMLImageElement> {
  const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
  const root = doc.documentElement;
  root.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  root.setAttribute('width', String(w));
  root.setAttribute('height', String(h));
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(root)], { type: 'image/svg+xml' }));
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => (URL.revokeObjectURL(url), resolve(img));
    img.onerror = () => (URL.revokeObjectURL(url), reject(new Error('svg')));
    img.src = url;
  });
}

/**
 * Draws `src` into a w x h box at 1/px resolution and snaps it to the palette.
 * `contain` keeps the picture's proportions (sitting on the bottom).
 */
export function pixelize(src: CanvasImageSource & { width: number; height: number }, w: number, h: number, px: number, contain = false, className = '') {
  const c = pixelCanvas(w / px, h / px, className);
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  const sw = (src as HTMLImageElement).naturalWidth || src.width;
  const sh = (src as HTMLImageElement).naturalHeight || src.height;
  if (contain && sw && sh) {
    const s = Math.min(c.width / sw, c.height / sh);
    g.drawImage(sharpShrink(src, sw, sh, sw * s, sh * s), Math.round((c.width - sw * s) / 2), Math.round(c.height - sh * s));
  } else g.drawImage(sharpShrink(src, sw, sh, c.width, c.height), 0, 0);
  return c;
}

/**
 * A crisp low-res copy: each output pixel takes the most common colour among the
 * source pixels it covers (after snapping them to the palette), instead of their
 * average. Edges stay hard, with no in-between blends.
 */
export function sharpShrink(src: CanvasImageSource, sw: number, sh: number, w: number, h: number, maxDist = 90): HTMLCanvasElement {
  const W = Math.max(1, Math.round(w));
  const H = Math.max(1, Math.round(h));
  const K = 4; // source samples per output pixel, each way
  const big = shrink(src, sw, sh, W * K, H * K);
  const bg = big.getContext('2d', { willReadFrequently: true })!;
  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  let src4: ImageData;
  try {
    src4 = bg.getImageData(0, 0, W * K, H * K);
  } catch {
    out.getContext('2d')!.drawImage(big, 0, 0, W, H);
    return out;
  }
  const d = src4.data;
  const lim = maxDist * maxDist;
  const cache = new Map<number, number>();
  // Snap each sample to the nearest palette colour (or a coarse step), as a key.
  const keyOf = (i: number) => {
    if (d[i + 3] < 110) return -1;
    const raw = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
    const hit = cache.get(raw);
    if (hit !== undefined) return hit;
    let best = lim;
    let key = ((d[i] & 0xf0) << 16) | ((d[i + 1] & 0xf0) << 8) | (d[i + 2] & 0xf0);
    for (const p of PALETTE) {
      const dist = (p[0] - d[i]) ** 2 + (p[1] - d[i + 1]) ** 2 + (p[2] - d[i + 2]) ** 2;
      if (dist < best) {
        best = dist;
        key = (p[0] << 16) | (p[1] << 8) | p[2];
      }
    }
    cache.set(raw, key);
    return key;
  };
  const og = out.getContext('2d')!;
  const res = og.createImageData(W, H);
  const r = res.data;
  const counts = new Map<number, number>();
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      counts.clear();
      for (let j = 0; j < K; j++) {
        for (let k = 0; k < K; k++) {
          const key = keyOf(((y * K + j) * W * K + (x * K + k)) * 4);
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }
      }
      let bestKey = -1;
      let bestN = -1;
      for (const [key, n] of counts) if (n > bestN) [bestKey, bestN] = [key, n];
      const o = (y * W + x) * 4;
      if (bestKey < 0) continue; // transparent
      r[o] = bestKey >> 16;
      r[o + 1] = (bestKey >> 8) & 255;
      r[o + 2] = bestKey & 255;
      r[o + 3] = 255;
    }
  }
  og.putImageData(res, 0, 0);
  return out;
}

/** A blocky full-size copy of a small pixel canvas (for saving pictures). */
export function blowUp(small: HTMLCanvasElement, scale: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = small.width * scale;
  c.height = small.height * scale;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.drawImage(small, 0, 0, c.width, c.height);
  return c;
}

/**
 * Like assetElement, but pixelated: the asset if it exists, otherwise the
 * fallback SVG, drawn into a w x h box at 1/px resolution.
 */
export function pixelAssetElement(key: string, fallbackSvg: string, w: number, h: number, px: number): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'asset';
  void (async () => {
    try {
      const img = (await loadImage(key)) ?? (await svgToImage(fallbackSvg, w, h));
      wrap.replaceChildren(pixelize(img, w, h, px, true));
    } catch {
      /* leave empty */
    }
  })();
  return wrap;
}

/** Plots a line one pixel at a time (canvas lines are always smoothed). */
export function plotLine(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  x0 = Math.round(x0);
  y0 = Math.round(y0);
  x1 = Math.round(x1);
  y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    g.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) (err += dy), (x0 += sx);
    if (e2 <= dx) (err += dx), (y0 += sy);
  }
}
