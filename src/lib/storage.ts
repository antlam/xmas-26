// Every localStorage access is wrapped: private mode, full storage or a
// disabled store must never break the app.
const PREFIX = 'xmas26:';

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function remove(key: string): void {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    /* ignore */
  }
}

// Storage keys shared between days and the home screen.
export const KEYS = {
  opened: 'opened', // number[]
  completed: 'completed', // number[]
  sound: 'sound', // boolean
  lights: 'day01.lights', // LightsState
  snowman: 'day02.snowman', // { pieceId: [col, row] } placed pieces
  reindeerBest: 'day03.best', // number
  catcher: 'day03.catcher', // 'reindeer' | 'snowman'
  rooms: 'day10.rooms', // string[] lit room ids
  flakes: 'day09.flakes', // string[] small PNG data URLs
  gallery: 'gallery', // GalleryItem[]
} as const;

function addToList(key: string, day: number) {
  const list = load<number[]>(key, []);
  if (!list.includes(day)) save(key, [...list, day]);
}

export const markOpened = (day: number) => addToList(KEYS.opened, day);
export const markCompleted = (day: number) => addToList(KEYS.completed, day);
export const isOpened = (day: number) => load<number[]>(KEYS.opened, []).includes(day);
export const isCompleted = (day: number) => load<number[]>(KEYS.completed, []).includes(day);
