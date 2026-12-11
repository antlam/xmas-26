// Pixel confetti: square bits that burst up from a point and flutter down.
// Draws on its own canvas over `host` (which must be position: relative) and
// removes itself when the last bit has fallen.

const COLORS = ['#c3402e', '#edc76a', '#f6eedd', '#6f9a63', '#9fd3e6', '#f3a3c0', '#b65fd6', '#e08a3c'];

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  spin: number;
  phase: number;
}

export function confetti(host: HTMLElement, from: { x: number; y: number }, amount = 140): () => void {
  const w = host.offsetWidth;
  const hgt = host.offsetHeight;
  const canvas = document.createElement('canvas');
  canvas.className = 'confetti';
  canvas.width = w;
  canvas.height = hgt;
  Object.assign(canvas.style, { position: 'absolute', inset: '0', width: `${w}px`, height: `${hgt}px`, pointerEvents: 'none', zIndex: '5' });
  host.appendChild(canvas);
  const g = canvas.getContext('2d')!;

  const rand = (a: number, b: number) => a + Math.random() * (b - a);
  const bits: Bit[] = [];
  // A burst from the word...
  for (let i = 0; i < amount; i++) {
    const angle = rand(-Math.PI * 0.92, -Math.PI * 0.08);
    const speed = rand(7, 17);
    bits.push({
      x: from.x + rand(-40, 40),
      y: from.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: Math.round(rand(2, 4)) * 3,
      color: COLORS[i % COLORS.length],
      spin: rand(0.1, 0.3),
      phase: rand(0, Math.PI * 2),
    });
  }
  // ...and a shower from the top.
  for (let i = 0; i < amount / 2; i++) {
    bits.push({
      x: rand(0, w),
      y: rand(-hgt * 0.5, -10),
      vx: rand(-1, 1),
      vy: rand(1, 3),
      size: Math.round(rand(2, 4)) * 3,
      color: COLORS[(i * 3) % COLORS.length],
      spin: rand(0.1, 0.3),
      phase: rand(0, Math.PI * 2),
    });
  }

  let raf = 0;
  let last = performance.now();
  const start = last;
  const step = (now: number) => {
    // Time-based, so a slow frame doesn't slow the confetti down.
    const dt = Math.min(3, (now - last) / 16.7);
    last = now;
    g.clearRect(0, 0, w, hgt);
    let alive = 0;
    for (const b of bits) {
      b.vy = Math.min(b.vy + 0.32 * dt, 4.5);
      b.vx *= Math.pow(0.985, dt);
      b.phase += b.spin * dt;
      b.x += (b.vx + Math.sin(b.phase) * 0.8) * dt;
      b.y += b.vy * dt;
      if (b.y > hgt + 20) continue;
      alive++;
      // Flip by squashing the width, snapped to whole pixels.
      const sw = Math.max(2, Math.round(Math.abs(Math.cos(b.phase)) * b.size));
      g.fillStyle = b.color;
      g.fillRect(Math.round(b.x - sw / 2), Math.round(b.y), sw, b.size);
    }
    if (alive && now - start < 6000) raf = requestAnimationFrame(step);
    else stop();
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    canvas.remove();
  };
  raf = requestAnimationFrame(step);
  return stop;
}
