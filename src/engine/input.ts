// Arrows + WASD + Space. `down` is held state; `pressed` is true for one update after a key goes down.
export type Action = 'left' | 'right' | 'up' | 'down' | 'action';

const KEYMAP: Record<string, Action> = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  Space: 'action', Enter: 'action',
};

export class Input {
  private held = new Set<Action>();
  private edges = new Set<Action>();

  private onDown = (e: KeyboardEvent) => {
    const a = KEYMAP[e.code];
    if (!a) return;
    // Enter still works on focused buttons and links (Back to House, etc.).
    // Space and the arrows always go to the game, so a focused button can't steal them.
    const t = e.target as HTMLElement | null;
    if (e.code === 'Enter' && t && (t.tagName === 'BUTTON' || t.tagName === 'A')) return;
    e.preventDefault();
    if (!this.held.has(a)) this.edges.add(a);
    this.held.add(a);
  };
  private onUp = (e: KeyboardEvent) => {
    const a = KEYMAP[e.code];
    if (!a) return;
    if (e.code !== 'Enter') e.preventDefault();
    this.held.delete(a);
  };
  private onBlur = () => this.held.clear();

  constructor() {
    window.addEventListener('keydown', this.onDown);
    window.addEventListener('keyup', this.onUp);
    window.addEventListener('blur', this.onBlur);
  }

  down(a: Action) {
    return this.held.has(a);
  }
  pressed(a: Action) {
    return this.edges.has(a);
  }
  /** Simulates a key press (e.g. clicking the screen = Space). */
  tap(a: Action) {
    this.edges.add(a);
  }
  /** -1, 0 or 1 */
  axisX() {
    return (this.down('right') ? 1 : 0) - (this.down('left') ? 1 : 0);
  }
  axisY() {
    return (this.down('down') ? 1 : 0) - (this.down('up') ? 1 : 0);
  }
  endFrame() {
    this.edges.clear();
  }
  destroy() {
    window.removeEventListener('keydown', this.onDown);
    window.removeEventListener('keyup', this.onUp);
    window.removeEventListener('blur', this.onBlur);
  }
}
