import manifest from '../data/assets.json';

// Every sprite and picture loads from a path in src/data/assets.json.
// Missing files are fine: callers draw a simple placeholder instead.
const paths = manifest.files as Record<string, string>;

export function assetUrl(key: string): string | null {
  const p = paths[key];
  if (!p) return null;
  return import.meta.env.BASE_URL + p.replace(/^\/+/, '');
}

const cache = new Map<string, Promise<HTMLImageElement | null>>();

/** Resolves to the loaded image, or null if the file is missing or broken. */
export function loadImage(key: string): Promise<HTMLImageElement | null> {
  let p = cache.get(key);
  if (!p) {
    const url = assetUrl(key);
    p = new Promise((resolve) => {
      if (!url) return resolve(null);
      const img = new Image();
      img.onload = () => resolve(img.naturalWidth > 0 ? img : null);
      img.onerror = () => resolve(null);
      img.src = url;
    });
    cache.set(key, p);
  }
  return p;
}

/**
 * An element that shows the asset if it exists, otherwise the fallback SVG
 * markup. The fallback shows first so nothing flickers in.
 */
export function assetElement(key: string, fallbackSvg: string, className = ''): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = `asset ${className}`.trim();
  wrap.innerHTML = fallbackSvg;
  void loadImage(key).then((img) => {
    if (!img) return;
    const el = document.createElement('img');
    el.src = img.src;
    el.alt = '';
    el.draggable = false;
    wrap.replaceChildren(el);
  });
  return wrap;
}
