import { reducedMotion } from '../config';
import { sfx } from '../lib/sound';
import { Input } from './input';
import './retro.css';

export type Phase = 'title' | 'playing' | 'ended';

export interface RetroGameHooks {
  /** Called at the start of every round. */
  reset(): void;
  /** Fixed-step update while playing (dt is always 1/60 s). */
  update(dt: number, input: Input): void;
  /** Draws the world. Also called on the title and end screens (as a backdrop). */
  render(g: CanvasRenderingContext2D, phase: Phase, t: number): void;
  isOver(): boolean;
  hud(): { left?: string; right?: string };
  titleLines(): string[];
  /** Big celebration lines for the end screen. */
  endLines(): string[];
  /** Runs once when a round finishes. */
  onEnd?(): void;
  /** Optional idle update on title / end screens (e.g. scenery drift). */
  idle?(dt: number): void;
  /** End screen: a lighter dim and text at the top, to show off the scene behind. */
  endShowcase?: boolean;
}

export interface RetroGameOpts {
  container: HTMLElement;
  title: string;
  width?: number;
  height?: number;
  controls: string[]; // e.g. ['← → move']
  hooks: RetroGameHooks;
}

const STEP = 1 / 60;
export const PIXEL_FONT = '"Press Start 2P", monospace';

/**
 * Shared arcade shell for Days 3, 5 and 11: cabinet frame, fixed-timestep loop,
 * input, HUD, start screen ("Press Space to start") and end screen.
 */
export class RetroGame {
  readonly canvas: HTMLCanvasElement;
  readonly g: CanvasRenderingContext2D;
  readonly input = new Input();
  readonly w: number;
  readonly h: number;
  phase: Phase = 'title';
  private raf = 0;
  private last = 0;
  private acc = 0;
  private t = 0;
  private endTimer = 0;
  private ro: ResizeObserver;
  private root: HTMLElement;
  private screen: HTMLElement;

  constructor(private opts: RetroGameOpts) {
    this.w = opts.width ?? 320;
    this.h = opts.height ?? 240;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.w;
    this.canvas.height = this.h;
    this.canvas.setAttribute('aria-label', `${opts.title} game. Press Space to start.`);
    this.canvas.tabIndex = 0;
    this.g = this.canvas.getContext('2d')!;
    this.g.imageSmoothingEnabled = false;

    this.root = document.createElement('div');
    this.root.className = 'cabinet-wrap';
    this.root.innerHTML = `
      <div class="cabinet">
        <div class="marquee"><span>${opts.title}</span></div>
        <div class="bezel"><div class="screen"></div></div>
        <div class="panel">
          <div class="stick" aria-hidden="true"><i></i></div>
          <div class="controls">${opts.controls.map((c) => `<span>${c}</span>`).join('')}</div>
          <div class="buttons" aria-hidden="true"><i></i><i></i></div>
        </div>
      </div>`;
    this.screen = this.root.querySelector('.screen')!;
    this.screen.appendChild(this.canvas);
    opts.container.appendChild(this.root);

    // Clicking the screen works like pressing Space: one big target for small hands.
    this.canvas.addEventListener('pointerdown', () => {
      this.canvas.focus();
      if (this.phase !== 'playing') this.input.tap('action');
    });

    this.ro = new ResizeObserver(() => this.layout());
    this.ro.observe(opts.container);
    this.layout();
  }

  private layout() {
    const r = this.opts.container.getBoundingClientRect();
    // Leave room for marquee (~70px) + panel (~90px) + bezel padding.
    const availH = r.height - 70 - 90 - 60;
    const availW = r.width - 120;
    const scale = Math.max(1, Math.min(availW / this.w, availH / this.h));
    this.canvas.style.width = `${Math.floor(this.w * scale)}px`;
    this.canvas.style.height = `${Math.floor(this.h * scale)}px`;
  }

  async start() {
    try {
      await document.fonts.load(`8px ${PIXEL_FONT}`);
    } catch {
      /* fall back to monospace */
    }
    this.opts.hooks.reset();
    this.canvas.focus({ preventScroll: true });
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number) => {
    this.acc += Math.min(0.25, (now - this.last) / 1000);
    this.last = now;
    while (this.acc >= STEP) {
      this.step();
      this.acc -= STEP;
    }
    this.draw();
    this.raf = requestAnimationFrame(this.frame);
  };

  private step() {
    const { hooks } = this.opts;
    this.t += STEP;
    if (this.phase === 'title') {
      hooks.idle?.(STEP);
      if (this.input.pressed('action')) {
        hooks.reset();
        this.phase = 'playing';
        sfx.start();
      }
    } else if (this.phase === 'playing') {
      hooks.update(STEP, this.input);
      if (hooks.isOver()) {
        this.phase = 'ended';
        this.endTimer = 0;
        sfx.win();
        hooks.onEnd?.();
      }
    } else {
      hooks.idle?.(STEP);
      this.endTimer += STEP;
      // A short pause so a held Space doesn't skip the celebration.
      if (this.endTimer > 1.2 && this.input.pressed('action')) {
        hooks.reset();
        this.phase = 'playing';
        sfx.start();
      }
    }
    this.input.endFrame();
  }

  private draw() {
    const { g, w, h } = this;
    const { hooks } = this.opts;
    g.imageSmoothingEnabled = false;
    hooks.render(g, this.phase, this.t);

    if (this.phase === 'playing') {
      const hud = hooks.hud();
      g.fillStyle = '#0008';
      g.fillRect(0, 0, w, 16);
      this.text(hud.left ?? '', 6, 4, 8, '#ffffff', 'left');
      this.text(hud.right ?? '', w - 6, 4, 8, '#edc76a', 'right');
      return;
    }

    const showcase = this.phase === 'ended' && hooks.endShowcase;
    if (showcase) {
      g.fillStyle = '#0c1d12cc';
      g.fillRect(0, 0, w, 24 + hooks.endLines().length * 16);
    } else {
      g.fillStyle = '#0c1d12cc';
      g.fillRect(0, 0, w, h);
    }
    const lines = this.phase === 'title' ? hooks.titleLines() : hooks.endLines();
    let y = showcase ? 10 : h / 2 - lines.length * 9 - 10;
    lines.forEach((line, i) => {
      const big = i === 0;
      this.text(line, w / 2, y, big ? Math.min(16, Math.floor((w - 24) / Math.max(1, line.length))) : 8, big ? '#edc76a' : '#f6eedd', 'center');
      y += big ? 26 : 16;
    });
    const blink = reducedMotion() || Math.floor(this.t * 2) % 2 === 0;
    const prompt = this.phase === 'title' ? 'PRESS SPACE TO START' : this.endTimer > 1.2 ? 'SPACE TO PLAY AGAIN' : '';
    if (prompt && blink) {
      if (showcase) {
        g.fillStyle = '#0c1d12cc';
        g.fillRect(0, h - 22, w, 22);
      }
      this.text(prompt, w / 2, showcase ? h - 15 : h - 34, 8, '#9cbf8a', 'center');
    }
  }

  text(s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign) {
    const g = this.g;
    g.font = `${size}px ${PIXEL_FONT}`;
    g.textAlign = align;
    g.textBaseline = 'top';
    g.fillStyle = '#000';
    g.fillText(s, x + 1, y + 1);
    g.fillStyle = color;
    g.fillText(s, x, y);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.input.destroy();
    this.root.remove();
  }
}
