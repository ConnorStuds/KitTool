const DB_NAME = 'ClubKitStudio';
const DB_VERSION = 4;

let pendingDatabaseWrites = 0;

async function trackDatabaseWrite(operation) {
  pendingDatabaseWrites += 1;
  try {
    return await operation();
  } finally {
    pendingDatabaseWrites = Math.max(0, pendingDatabaseWrites - 1);
  }
}

export function getPendingDatabaseWriteCount() {
  return pendingDatabaseWrites;
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains('clubs')) {
        db.createObjectStore('clubs', { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains('garments')) {
        db.createObjectStore('garments', { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains('layoutPresets')) {
        db.createObjectStore('layoutPresets', { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains('garmentColours')) {
        db.createObjectStore('garmentColours', { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function getAllRecords(storeName) {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readonly');
    const request = transaction.objectStore(storeName).getAll();

    request.onsuccess = () => {
      resolve(request.result || []);
      db.close();
    };

    request.onerror = () => {
      reject(request.error);
      db.close();
    };
  });
}

export async function saveRecord(storeName, record) {
  return trackDatabaseWrite(async () => {
    const db = await openDatabase();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readwrite');

      transaction.objectStore(storeName).put(record);

      transaction.oncomplete = () => {
        resolve(record);
        db.close();
      };

      transaction.onerror = () => {
        reject(transaction.error);
        db.close();
      };

      transaction.onabort = () => {
        reject(transaction.error || new Error('Database save was cancelled'));
        db.close();
      };
    });
  });
}

export async function deleteRecord(storeName, id) {
  return trackDatabaseWrite(async () => {
    const db = await openDatabase();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readwrite');
      transaction.objectStore(storeName).delete(id);

      transaction.oncomplete = () => {
        resolve();
        db.close();
      };

      transaction.onerror = () => {
        reject(transaction.error);
        db.close();
      };

      transaction.onabort = () => {
        reject(transaction.error || new Error('Database deletion was cancelled'));
        db.close();
      };
    });
  });
}

export async function deleteGarmentsAndSaveClubs(garmentIds, updatedClubs) {
  return trackDatabaseWrite(async () => {
    const db = await openDatabase();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['garments', 'clubs'], 'readwrite');
      const garmentStore = transaction.objectStore('garments');
      const clubStore = transaction.objectStore('clubs');

      garmentIds.forEach((id) => garmentStore.delete(id));
      updatedClubs.forEach((club) => clubStore.put(club));

      transaction.oncomplete = () => {
        db.close();
        resolve();
      };

      transaction.onerror = () => {
        db.close();
        reject(transaction.error || new Error('Could not delete garments'));
      };

      transaction.onabort = () => {
        db.close();
        reject(transaction.error || new Error('Garment deletion was cancelled'));
      };
    });
  });
}

export async function writeGarmentColourBatch(updatedGarments, deletedGarmentIds, updatedClubs) {
  return trackDatabaseWrite(async () => {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['garments', 'clubs'], 'readwrite');
      const garmentStore = transaction.objectStore('garments');
      const clubStore = transaction.objectStore('clubs');
      deletedGarmentIds.forEach((id) => garmentStore.delete(id));
      updatedGarments.forEach((garment) => garmentStore.put(garment));
      updatedClubs.forEach((club) => clubStore.put(club));
      transaction.oncomplete = () => { db.close(); resolve(); };
      transaction.onerror = () => { db.close(); reject(transaction.error || new Error('Could not save bulk garment colour deletion')); };
      transaction.onabort = () => { db.close(); reject(transaction.error || new Error('Bulk garment colour deletion was cancelled')); };
    });
  });
}

export function writeRecordCollections(recordsByStore, replaceExisting = false) {
  return trackDatabaseWrite(async () => {
    const db = await openDatabase();
    const storeNames = Object.keys(recordsByStore);

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeNames, 'readwrite');

      for (const storeName of storeNames) {
        const store = transaction.objectStore(storeName);
        if (replaceExisting) store.clear();

        for (const record of recordsByStore[storeName]) {
          store.put(record);
        }
      }

      transaction.oncomplete = () => {
        db.close();
        resolve();
      };

      transaction.onerror = () => {
        db.close();
        reject(transaction.error || new Error('Could not save project data'));
      };

      transaction.onabort = () => {
        db.close();
        reject(transaction.error || new Error('Project data update was cancelled'));
      };
    });
  });
}

