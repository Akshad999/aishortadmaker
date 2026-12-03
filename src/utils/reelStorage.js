function openReelDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('admaker-local-reels', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('videos');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function accessReel(mode, operation) {
  const database = await openReelDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction('videos', mode);
      const request = operation(transaction.objectStore('videos'));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export const saveReelVideo = (id, blob) => accessReel('readwrite', (store) => store.put(blob, id));
export const loadReelVideo = (id) => accessReel('readonly', (store) => store.get(id));
export const deleteReelVideo = (id) => accessReel('readwrite', (store) => store.delete(id));
