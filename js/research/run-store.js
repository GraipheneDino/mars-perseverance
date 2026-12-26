/** Benchmark runs saved in this browser. They are too large for localStorage. */
import { DEFAULT_BOULDER_PCT } from './map-generator.js';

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

/** Adds what version 1.3.0 introduced to runs saved by older versions. */
function upgradeRun(run) {
    if (run.schemaVersion >= 2) return run;
    return {
        ...run,
        config: { ...run.config, boulderPcts: [DEFAULT_BOULDER_PCT] },
        records: run.records.map((record) => ({
            ...record, boulderPct: record.mapType === 'random' ? DEFAULT_BOULDER_PCT : null
        }))
    };
}

/** @param {Run} run */
export function saveRun(run) {
    return withStore('readwrite', (store) => store.put(run));
}

/** @returns {Promise<Run[]>} Newest first. */
export async function loadRuns() {
    const runs = await withStore('readonly', (store) => store.getAll());
    // Ids are timestamps, so the database returns the oldest first.
    return runs.reverse().map(upgradeRun);
}

export function deleteRun(id) {
    return withStore('readwrite', (store) => store.delete(id));
}
