import { loadImage } from '../lib/assets';

export type Painter = (g: CanvasRenderingContext2D, w: number, h: number) => void;

/**
 * Loads a sprite at a small pixel size. Kid drawings (any size PNG) are
 * downscaled to w x h, with alpha snapped to on/off for crisp pixel edges.
 * If the file is missing, `fallback` paints a placeholder instead.
 * Draw the result with imageSmoothingEnabled = false for the pixel-art look.
 */
export async function loadSprite(key: string, w: number, h: number, fallback: Painter): Promise<HTMLCanvasElement> {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const img = await loadImage(key);
  if (img) {
    // Fit inside the box, keeping the drawing's proportions, sitting on the bottom.
    const s = Math.min(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * s;
    const dh = img.naturalHeight * s;
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, (w - dw) / 2, h - dh, dw, dh);
    try {
      const data = g.getImageData(0, 0, w, h);
      for (let i = 3; i < data.data.length; i += 4) data.data[i] = data.data[i] > 110 ? 255 : 0;
      g.putImageData(data, 0, 0);
    } catch {
      /* tainted canvas: keep the smooth version */
    }
  } else {
    g.imageSmoothingEnabled = false;
    fallback(g, w, h);
  }
  return c;
}

/** Helper for pixel placeholders: draws rows of characters as coloured pixels. */
export function pixelArt(rows: string[], palette: Record<string, string>): Painter {
  return (g, w, h) => {
    const ph = h / rows.length;
    const pw = w / rows[0].length;
    rows.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        const col = palette[ch];
        if (!col) return;
        g.fillStyle = col;
        g.fillRect(Math.floor(x * pw), Math.floor(y * ph), Math.ceil(pw), Math.ceil(ph));
      });
    });
  };
}

/** Mirror a sprite horizontally (for facing left/right). */
export function flipped(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const g = c.getContext('2d')!;
  g.translate(src.width, 0);
  g.scale(-1, 1);
  g.drawImage(src, 0, 0);
  return c;
}
