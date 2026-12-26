/** Runs a benchmark off the main thread, so that the page stays responsive. */

const PROGRESS_INTERVAL_MS = 100;

self.addEventListener('message', async ({ data: { config, environment } }) => {
    let lastProgress = 0;
    const onProgress = (done, total) => {
        const now = performance.now();
        if (now - lastProgress < PROGRESS_INTERVAL_MS) return;
        lastProgress = now;
        self.postMessage({ type: 'progress', done, total });
    };

    try {
        // A static import would wait for the engine to load before the listener is added, and
        // the message would be lost.
        const { runBenchmark } = await import('./benchmark.js');
        self.postMessage({ type: 'complete', run: runBenchmark(config, { environment, onProgress }) });
    } catch (error) {
        self.postMessage({ type: 'error', message: error.message });
    }
});
