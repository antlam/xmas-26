// The snowman the family built on Day 2, as saved in this browser.
// Day 3 uses it too, as a stand-in for the reindeer.
import { load, KEYS } from '../../lib/storage';
import { CORE, PAL, PIECES } from './pieces';

export type Spot = [number, number]; // top-left, in art pixels

/** Saved positions; older saves were just a list of placed pieces. */
export function loadSpots(): Map<string, Spot> {
  const raw = load<unknown>(KEYS.snowman, {});
  const spots = new Map<string, Spot>();
  if (Array.isArray(raw)) {
    for (const id of raw) {
      const p = PIECES.find((q) => q.id === id);
      if (p) spots.set(p.id, [...p.at]);
    }
  } else if (raw && typeof raw === 'object') {
    for (const [id, at] of Object.entries(raw as Record<string, unknown>)) {
      if (PIECES.some((q) => q.id === id) && Array.isArray(at) && at.length === 2 && at.every((n) => Number.isFinite(n))) spots.set(id, [at[0], at[1]]);
    }
  }
  return spots;
}

/** Friends and sparkles stay in the globe: they aren't part of the snowman himself. */
const LEFT_OUT = new Set(['penguin', 'sparkles1', 'sparkles2']);

export interface SnowmanSprite {
  /** The snowman facing right, one game pixel per art pixel. */
  canvas: HTMLCanvasElement;
  /** Where his head is on the canvas (facing right). */
  head: { x: number; y: number; w: number; h: number };
  /** The tip of his carrot nose, if he has one (facing right). */
  nose: { x: number; y: number } | null;
}

/** Draws the saved snowman into one small sprite, or null if his three snowballs aren't out. */
export function snowmanSprite(spots = loadSpots()): SnowmanSprite | null {
  if (!CORE.every((id) => spots.has(id))) return null;
  const parts = PIECES.filter((p) => spots.has(p.id) && !LEFT_OUT.has(p.id)).sort((a, b) => a.z - b.z);
  const at = (id: string) => spots.get(id)!;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of parts) {
    const [x, y] = at(p.id);
    p.rows.forEach((row, r) =>
      [...row].forEach((ch, c) => {
        if (!PAL[ch]) return;
        x0 = Math.min(x0, x + c);
        y0 = Math.min(y0, y + r);
        x1 = Math.max(x1, x + c + 1);
        y1 = Math.max(y1, y + r + 1);
      }),
    );
  }
  const canvas = document.createElement('canvas');
  canvas.width = x1 - x0;
  canvas.height = y1 - y0;
  const g = canvas.getContext('2d')!;
  for (const p of parts) {
    const [x, y] = at(p.id);
    p.rows.forEach((row, r) =>
      [...row].forEach((ch, c) => {
        if (!PAL[ch]) return;
        g.fillStyle = PAL[ch];
        g.fillRect(x + c - x0, y + r - y0, 1, 1);
      }),
    );
  }
  const head = PIECES.find((p) => p.id === 'head')!;
  const [hx, hy] = at('head');
  const carrot = spots.get('carrot');
  return {
    canvas,
    head: { x: hx - x0, y: hy - y0, w: head.rows[0].length, h: head.rows.length },
    // The carrot's tip is the last pixel of its middle row.
    nose: carrot ? { x: carrot[0] + 4 - x0, y: carrot[1] + 1 - y0 } : null,
  };
}
