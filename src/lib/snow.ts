import { reducedMotion } from '../config';

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  drift: number;
  phase: number;
  img?: HTMLImageElement;
  rot: number;
  vr: number;
}

/**
 * Gentle snowfall on a full-size canvas. `special` images (Day 9's saved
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

  const resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const r = canvas.getBoundingClientRect();
    w = r.width;
    hgt = r.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(hgt * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (still) draw();
  };

  const make = (anywhere: boolean, img?: HTMLImageElement): Flake => ({
    x: Math.random() * w,
    y: anywhere ? Math.random() * hgt : -40,
    r: img ? 34 + Math.random() * 22 : 1 + Math.random() * 3,
    vy: img ? 14 + Math.random() * 10 : 18 + Math.random() * 40,
    drift: 10 + Math.random() * 20,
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
        g.save();
        g.globalAlpha = 0.9;
        g.translate(x, f.y);
        g.rotate(f.rot);
        g.drawImage(f.img, -f.r, -f.r, f.r * 2, f.r * 2);
        g.restore();
      } else {
        g.globalAlpha = 0.55 + f.r * 0.12;
        g.fillStyle = '#f6eedd';
        g.beginPath();
        g.arc(x, f.y, f.r, 0, Math.PI * 2);
        g.fill();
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
      if (f.y > hgt + 60) Object.assign(f, make(false, f.img));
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
