// Story Bank lines ke fingerprints (vectors) IndexedDB mein.
// IndexedDB browser ka apna database hai: har user ke Chrome mein alag, kahin bahar nahi jaata.
// Har record: { id (Story Bank item ka id), text (kis text ka fingerprint hai), vector }

export interface VectorRecord {
  id: string;
  text: string;
  vector: number[];
}

const DB_NAME = "linkedin-assistant";
const STORE = "passages";

let dbPromise: Promise<IDBDatabase> | null = null;

// Database kholo (pehli baar ho to "passages" drawer bana do)
function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = null;
        reject(req.error);
      };
    });
  }
  return dbPromise;
}

// Ek transaction chalao aur khatam hone tak ruko
async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = work(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req ? req.result : undefined);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function getAllVectors(): Promise<VectorRecord[]> {
  return (await run<VectorRecord[]>("readonly", (s) => s.getAll())) ?? [];
}

export async function putVectors(records: VectorRecord[]): Promise<void> {
  if (!records.length) return;
  await run("readwrite", (s) => {
    for (const r of records) s.put(r);
  });
}

export async function deleteVectors(ids: string[]): Promise<void> {
  if (!ids.length) return;
  await run("readwrite", (s) => {
    for (const id of ids) s.delete(id);
  });
}
