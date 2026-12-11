// Keepsakes (Days 4, 6, 7, 9) are PNG pictures. They're kept in the browser's
// IndexedDB rather than localStorage: localStorage holds only ~5 MB, which a
// handful of paintings would fill. Everything stays on this computer.
// Every access is wrapped so a missing or blocked database never breaks a day.

export interface GalleryItem {
  id: string;
  day: number;
  title: string;
  createdAt: number;
  blob: Blob;
}

const DB_NAME = 'xmas26';
const STORE = 'gallery';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function withStore<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((b) => resolve(b), 'image/png');
    } catch {
      resolve(null);
    }
  });
}

/** Saves a picture to the gallery. Returns false if it couldn't be saved. */
export async function addToGallery(day: number, title: string, canvas: HTMLCanvasElement): Promise<boolean> {
  try {
    const blob = await canvasToBlob(canvas);
    if (!blob) return false;
    const item: GalleryItem = { id: `${day}-${Date.now()}`, day, title, createdAt: Date.now(), blob };
    await withStore('readwrite', (s) => s.put(item));
    return true;
  } catch {
    return false;
  }
}

export async function listGallery(): Promise<GalleryItem[]> {
  try {
    const items = await withStore<GalleryItem[]>('readonly', (s) => s.getAll() as IDBRequest<GalleryItem[]>);
    return items.sort((a, b) => a.createdAt - b.createdAt);
  } catch {
    return [];
  }
}

export async function removeFromGallery(id: string): Promise<void> {
  try {
    await withStore('readwrite', (s) => s.delete(id));
  } catch {
    /* ignore */
  }
}
