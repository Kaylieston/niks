/** Ảnh tiến triển: chỉ lưu trong IndexedDB trên thiết bị này, không tải lên đâu cả. */
export type Photo = { id: string; date: string; blob: Blob; w: number; h: number; createdAt: number; userId?: string };

const DB = "niks-local", STORE = "photos";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 2);
    req.onupgradeneeded = () => {
      const db = req.result;
      const store = db.objectStoreNames.contains(STORE)
        ? req.transaction!.objectStore(STORE)
        : db.createObjectStore(STORE, { keyPath: "id" });
      if (!store.indexNames.contains("date")) store.createIndex("date", "date");
      if (!store.indexNames.contains("userId")) store.createIndex("userId", "userId");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then((db) => new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => { resolve(req.result); db.close(); };
    tx.onabort = () => { reject(tx.error); db.close(); };
  }));
}

/** Called only with the permission returned by the authenticated state endpoint. */
export async function migrateLegacyPhotos(userId: string) {
  if (!userId) throw new Error("Missing photo owner");
  await run("readwrite", (store) => {
    const request = store.openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return;
      const photo: Photo = cursor.value;
      if (photo.userId === undefined) cursor.update({ ...photo, userId });
      cursor.continue();
    };
    return request;
  });
}

export async function listPhotos(userId: string): Promise<Photo[]> {
  if (!userId) return [];
  const mine = await run<Photo[]>("readonly", (store) => store.index("userId").getAll(userId));
  return mine.sort((a, b) => (a.date === b.date ? a.createdAt - b.createdAt : a.date < b.date ? -1 : 1));
}

export async function deletePhoto(id: string, userId: string) {
  if (!userId) return;
  await run("readwrite", (store) => {
    const request = store.openCursor(id);
    request.onsuccess = () => {
      const cursor = request.result;
      if (cursor && cursor.value.userId === userId) cursor.delete();
    };
    return request;
  });
}

export async function deleteAccountPhotos(userId: string) {
  if (!userId) return;
  await run("readwrite", (store) => {
    const request = store.index("userId").openCursor(userId);
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return;
      cursor.delete();
      cursor.continue();
    };
    return request;
  });
}

/** Thu nhỏ ảnh (cạnh dài 1080px) rồi lưu */
export async function addPhoto(file: File, date: string, userId: string): Promise<Photo> {
  if (!userId) throw new Error("Missing photo owner");
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml" || file.size > 20 * 1024 * 1024) {
    throw new Error("Unsupported photo");
  }
  const img = await loadImage(file);
  if (img.naturalWidth * img.naturalHeight > 50_000_000) throw new Error("Photo dimensions exceed limit");
  const scale = Math.min(1, 1080 / Math.max(img.width, img.height));
  const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  canvas.getContext("2d")!.drawImage(img, 0, 0, w, h);
  const blob: Blob = await new Promise((r, j) => canvas.toBlob((b) => (b ? r(b) : j(new Error("encode"))), "image/jpeg", 0.85));
  const photo: Photo = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, date, blob, w, h, createdAt: Date.now(), userId };
  await run("readwrite", (s) => s.add(photo));
  return photo;
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("image")); };
    img.src = url;
  });
}
