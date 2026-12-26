/** Runs a benchmark off the main thread, so that the page stays responsive. */
import { runBenchmark } from './benchmark.js';

const PROGRESS_INTERVAL_MS = 100;

self.addEventListener('message', ({ data: { config, environment } }) => {
    let lastProgress = 0;
    const onProgress = (done, total) => {
        const now = performance.now();
        if (now - lastProgress < PROGRESS_INTERVAL_MS) return;
        lastProgress = now;
        self.postMessage({ type: 'progress', done, total });
    };

    try {
        self.postMessage({ type: 'complete', run: runBenchmark(config, { environment, onProgress }) });
    } catch (error) {
        self.postMessage({ type: 'error', message: error.message });
    }
});
