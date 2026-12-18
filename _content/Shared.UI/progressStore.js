// Learner progress in IndexedDB. Used by IndexedDbProgressStore (C#) through JS interop.
// Stores: "progress" holds one record under the key "user"; "cards" holds one record per phrase, keyed by phraseId.

const DB_NAME = 'italiano-per-viaggiatori';
const DB_VERSION = 1;

let dbPromise;

function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in globalThis) || !globalThis.indexedDB) {
        reject(new Error('IndexedDB is not available in this browser.'));
        return;
      }
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('progress')) {
          db.createObjectStore('progress');
        }
        if (!db.objectStoreNames.contains('cards')) {
          db.createObjectStore('cards', { keyPath: 'phraseId' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('The progress database is blocked by another open tab.'));
    });
    // Let a later call try again instead of caching the failure.
    dbPromise.catch(() => { dbPromise = undefined; });
  }
  return dbPromise;
}

function run(storeName, mode, action) {
  return openDb().then(db => new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, mode);
    const request = action(transaction.objectStore(storeName));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error ?? new Error('The transaction was aborted.'));
  }));
}

export async function getProgress() {
  return (await run('progress', 'readonly', store => store.get('user'))) ?? null;
}

export async function putProgress(progress) {
  await run('progress', 'readwrite', store => store.put(progress, 'user'));
}

export async function getAllCards() {
  return await run('cards', 'readonly', store => store.getAll());
}

export async function putCard(card) {
  await run('cards', 'readwrite', store => store.put(card));
}
