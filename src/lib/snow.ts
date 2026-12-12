import { reducedMotion } from '../config';

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  drift: number;
  phase: number;
  img?: HTMLImageElement;
  sprite?: HTMLCanvasElement;
  rot: number;
  vr: number;
}

const PX = 4; // one snow pixel = 4 screen pixels

/**
 * Turns a saved snowflake into a crisp pixel version `size` snow pixels wide:
 * shrunk smoothly, then every pixel that's mostly line becomes solid white and
 * the edges a pale icy blue. Shrinking alone averages thin lines into the sky
 * and leaves a faint smudge.
 */
function pixelate(img: HTMLImageElement, size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, size, size);
  const data = g.getImageData(0, 0, size, size);
  const d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a > 35) {
      d[i] = 255; d[i + 1] = 255; d[i + 2] = 255; d[i + 3] = 255;
    } else if (a > 12) {
      d[i] = 191; d[i + 1] = 232; d[i + 2] = 255; d[i + 3] = 255;
    } else d[i + 3] = 0;
  }
  g.putImageData(data, 0, 0);
  return c;
}

/**
 * Gentle pixel snowfall. `special` images (Day 9's saved
 * snowflakes) drift down among the ordinary flakes, larger and slower.
 */
export function startSnow(canvas: HTMLCanvasElement, special: string[] = [], density = 1) {
  const g = canvas.getContext('2d')!;
  const still = reducedMotion();
  let w = 0;
  let hgt = 0;
  let raf = 0;
  let last = performance.now();
  const flakes: Flake[] = [];
  const images: HTMLImageElement[] = [];

  for (const src of special) {
    const img = new Image();
    img.src = src;
    images.push(img);
  }

  canvas.classList.add('pixel');
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    w = Math.max(1, Math.round(r.width / PX));
    hgt = Math.max(1, Math.round(r.height / PX));
    canvas.width = w;
    canvas.height = hgt;
    if (still) draw();
  };

  const make = (anywhere: boolean, img?: HTMLImageElement): Flake => ({
    x: Math.random() * w,
    y: anywhere ? Math.random() * hgt : -12,
    r: img ? 9 + Math.round(Math.random() * 4) : Math.random() < 0.75 ? 1 : 2,
    vy: (img ? 14 + Math.random() * 10 : 18 + Math.random() * 40) / PX,
    drift: (10 + Math.random() * 20) / PX,
    phase: Math.random() * Math.PI * 2,
    img,
    rot: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
  });

  resize();
  const count = Math.round(140 * density);
  for (let i = 0; i < count; i++) flakes.push(make(true));
  // Each saved snowflake appears twice so they show up often.
  images.forEach((img) => {
    flakes.push(make(true, img));
    flakes.push(make(true, img));
  });

  function draw() {
    g.clearRect(0, 0, w, hgt);
    for (const f of flakes) {
      const x = f.x + Math.sin(f.phase) * f.drift;
      if (f.img) {
        if (!f.img.complete || !f.img.naturalWidth) continue;
        f.sprite ??= pixelate(f.img, f.r * 2);
        g.drawImage(f.sprite, Math.round(x - f.r), Math.round(f.y - f.r));
      } else {
        g.fillStyle = f.r > 1 ? '#ffffff' : '#f6eedd';
        g.fillRect(Math.round(x), Math.round(f.y), f.r, f.r);
      }
    }
    g.globalAlpha = 1;
  }

  function tick(t: number) {
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    for (const f of flakes) {
      f.y += f.vy * dt;
      f.phase += dt * 0.8;
      f.rot += f.vr * dt;
      if (f.y > hgt + 16) Object.assign(f, make(false, f.img), { sprite: undefined });
    }
    draw();
    raf = requestAnimationFrame(tick);
  }

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  if (still) draw();
  else raf = requestAnimationFrame(tick);
  // Redraw once saved images have loaded (matters for reduced motion).
  images.forEach((img) => img.addEventListener('load', () => still && draw()));

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
  };
}
