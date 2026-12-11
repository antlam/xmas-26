export const SVGNS = 'http://www.w3.org/2000/svg';

export function svg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
  parent?: Element,
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  parent?.appendChild(el);
  return el;
}

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  children: (Node | string)[] = [],
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else el.setAttribute(k, v);
  }
  el.append(...children);
  return el;
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const pick = <T>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

/**
 * Scales a fixed-size design box (w x h) to fit inside `stage`, centred.
 * Days lay things out in design pixels and convert pointer events with toLocal.
 */
export function fitBox(stage: HTMLElement, w: number, h: number) {
  const box = document.createElement('div');
  box.className = 'fit-box';
  box.style.width = `${w}px`;
  box.style.height = `${h}px`;
  stage.appendChild(box);
  let scale = 1;
  const layout = () => {
    const r = stage.getBoundingClientRect();
    scale = Math.min(r.width / w, r.height / h);
    box.style.transform = `translate(${(r.width - w * scale) / 2}px, ${(r.height - h * scale) / 2}px) scale(${scale})`;
  };
  const ro = new ResizeObserver(layout);
  ro.observe(stage);
  layout();
  return {
    box,
    toLocal(e: { clientX: number; clientY: number }) {
      const r = box.getBoundingClientRect();
      return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
    },
    destroy() {
      ro.disconnect();
      box.remove();
    },
  };
}

/** Pointer position in a canvas's design units (its CSS size before any scaling). */
export function canvasPoint(canvas: HTMLCanvasElement, e: { clientX: number; clientY: number }, designW: number, designH: number) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * designW, y: ((e.clientY - r.top) / r.height) * designH };
}

/** A canvas drawn at 2x for crisp results, sized w x h in design units. */
export function hiDpiCanvas(w: number, h: number, className = '', ratio = 2) {
  const c = document.createElement('canvas');
  c.width = w * ratio;
  c.height = h * ratio;
  c.style.width = `${w}px`;
  c.style.height = `${h}px`;
  if (className) c.className = className;
  const g = c.getContext('2d')!;
  g.scale(ratio, ratio);
  return { canvas: c, g };
}
