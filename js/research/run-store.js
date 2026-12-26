/** Benchmark runs saved in this browser. They are too large for localStorage. */
const DATABASE_NAME = 'mars-benchmark-lab';
const STORE_NAME = 'runs';

/** @typedef {import('./analysis.js').Run} Run */

function toPromise(request) {
    return new Promise((resolve, reject) => {
        request.addEventListener('success', () => resolve(request.result));
        request.addEventListener('error', () => reject(request.error));
    });
}

async function withStore(mode, action) {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.addEventListener('upgradeneeded', () => {
        request.result.createObjectStore(STORE_NAME, { keyPath: 'id' });
    });
    const database = await toPromise(request);
    try {
        return await toPromise(action(database.transaction(STORE_NAME, mode).objectStore(STORE_NAME)));
    } finally {
        database.close();
    }
}

/** @param {Run} run */
export function saveRun(run) {
    return withStore('readwrite', (store) => store.put(run));
}

/** @returns {Promise<Run[]>} Newest first. */
export async function loadRuns() {
    const runs = await withStore('readonly', (store) => store.getAll());
    return runs.reverse(); // Ids are timestamps, so the database returns the oldest first.
}

export function deleteRun(id) {
    return withStore('readwrite', (store) => store.delete(id));
}
