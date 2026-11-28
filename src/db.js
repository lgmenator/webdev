// Локальна база даних на IndexedDB.
// settings: один запис {id:'main', account, name, tariff, initial}
// readings: {id, date, previous, current, diff, tariff, sum, createdAt}

const DB_NAME = 'meter-db';
const DB_VERSION = 1;
let dbPromise;

function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('readings')) {
          const s = db.createObjectStore('readings', { keyPath: 'id', autoIncrement: true });
          s.createIndex('date', 'date');
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

async function run(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export const getSettings = () => run('settings', 'readonly', (s) => s.get('main'));
export const saveSettings = (data) => run('settings', 'readwrite', (s) => s.put({ ...data, id: 'main' }));

/** Усі показники, впорядковані за датою, потім за часом внесення. */
export async function getReadings() {
  const all = (await run('readings', 'readonly', (s) => s.getAll())) || [];
  return all.sort((a, b) => (a.date === b.date ? a.id - b.id : a.date < b.date ? -1 : 1));
}

export const addReading = (r) => run('readings', 'readwrite', (s) => s.add({ ...r, createdAt: Date.now() }));
export const deleteReading = (id) => run('readings', 'readwrite', (s) => s.delete(id));
