import { ALGORITHMS } from '../core/pathfinding.js';
import { MAP_TYPES, normalizeConfig } from '../research/benchmark.js';
import { DEFAULT_BOULDER_PCT } from '../research/map-generator.js';
import { ALGORITHM_LABELS, MAP_TYPE_LABELS } from '../research/metrics.js';
import { deleteRun, loadRuns, saveRun } from '../research/run-store.js';
import { setRenderingEnabled } from '../scene/engine.js';
import { getElement } from './dom.js';
import { getShownRunId, hideRun, initLabResults, showRun } from './lab-results.js';
import { registerView } from './router.js';
import { showToast } from './toast.js';

const SIZES = [10, 20, 50, 100];
const DEFAULT_SIZES = [10, 20, 50];
const BOULDER_PCTS = [0, 10, 20, 25, 30, 35];

const form = getElement('lab-form');
const runButton = getElement('btn-lab-run');
const cancelButton = getElement('btn-lab-cancel');
const progressPanel = getElement('lab-progress');
const progressBar = getElement('lab-progress-bar');
const progressText = getElement('lab-progress-text');

/** @type {Worker | null} */
let worker = null;

function createCheckbox(name, value, label, isChecked) {
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.name = name;
    input.value = value;
    input.defaultChecked = isChecked;

    const wrapper = document.createElement('label');
    wrapper.className = 'lab-option';
    wrapper.append(input, label);
    return wrapper;
}

function renderOptions() {
    getElement('lab-algorithms').append(...ALGORITHMS.map((algorithm) =>
        createCheckbox('algorithms', algorithm, ALGORITHM_LABELS[algorithm], true)));
    getElement('lab-map-types').append(...MAP_TYPES.map((type) =>
        createCheckbox('mapTypes', type, MAP_TYPE_LABELS[type], true)));
    getElement('lab-sizes').append(...SIZES.map((size) =>
        createCheckbox('sizes', size, `${size}×${size}`, DEFAULT_SIZES.includes(size))));
    getElement('lab-boulder-pcts').append(...BOULDER_PCTS.map((percent) =>
        createCheckbox('boulderPcts', percent, `${percent}%`, percent === DEFAULT_BOULDER_PCT)));
}

function readConfig() {
    const data = new FormData(form);
    return normalizeConfig({
        seed: data.get('seed').trim() || '1',
        algorithms: data.getAll('algorithms'),
        mapTypes: data.getAll('mapTypes'),
        sizes: data.getAll('sizes').map(Number),
        boulderPcts: data.getAll('boulderPcts').map(Number),
        mapsPerCondition: data.get('mapsPerCondition') === '' ? NaN : Number(data.get('mapsPerCondition')),
        timingRepeats: data.get('timingRepeats') === '' ? NaN : Number(data.get('timingRepeats'))
    });
}

function showProgress(done, total, startTime) {
    const remaining = ((performance.now() - startTime) / done) * (total - done);
    progressBar.style.width = `${(done / total) * 100}%`;
    progressText.textContent = done === 0
        ? 'Warming up...'
        : `Map ${done} of ${total}, about ${Math.ceil(remaining / 1000)} s left`;
}

function setRunning(isRunning) {
    runButton.disabled = isRunning;
    runButton.textContent = isRunning ? 'Running...' : 'Run Benchmark';
    progressPanel.hidden = !isRunning;
}

function stopWorker() {
    worker?.terminate();
    worker = null;
    setRunning(false);
}

async function handleComplete(run) {
    stopWorker();
    showRun(run);
    try {
        await saveRun(run);
        showToast('Benchmark complete', 'success');
    } catch (error) {
        console.error('Could not save the run:', error);
        showToast('This run could not be saved. Export it to keep it.');
    }
    await renderSavedRuns();
}

function startBenchmark(event) {
    event.preventDefault();
    let config;
    try {
        config = readConfig();
    } catch (error) {
        showToast(error.message);
        return;
    }

    const startTime = performance.now();
    setRunning(true);
    showProgress(0, 1, startTime);

    worker = new Worker(new URL('../research/worker.js', import.meta.url), { type: 'module' });
    worker.addEventListener('message', ({ data }) => {
        if (data.type === 'progress') {
            showProgress(data.done, data.total, startTime);
        } else if (data.type === 'complete') {
            handleComplete(data.run);
        } else {
            stopWorker();
            showToast(data.message);
        }
    });
    worker.addEventListener('error', ({ message }) => {
        stopWorker();
        showToast(`Benchmark failed. ${message ?? ''}`);
    });
    worker.postMessage({
        config,
        environment: { runtime: navigator.userAgent, logicalProcessors: navigator.hardwareConcurrency }
    });
}

function createSavedRunItem(run) {
    const { config, records } = run;
    const item = document.createElement('li');
    item.className = 'flex items-center gap-2';

    const openButton = document.createElement('button');
    openButton.type = 'button';
    openButton.className = 'lab-saved-run flex-1';
    openButton.textContent = `${new Date(run.id).toLocaleString()} · seed ${config.seed} · ${records.length.toLocaleString('en-US')} records`;
    openButton.addEventListener('click', () => showRun(run));

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'px-2 py-1 text-red-400 hover:bg-red-900/30 rounded';
    deleteButton.textContent = '✕';
    deleteButton.setAttribute('aria-label', `Delete run from ${new Date(run.id).toLocaleString()}`);
    deleteButton.addEventListener('click', async () => {
        if (!window.confirm('Delete this run? Export it first if you still need the data.')) return;
        await deleteRun(run.id);
        if (getShownRunId() === run.id) hideRun();
        await renderSavedRuns();
    });

    item.append(openButton, deleteButton);
    return item;
}

/** Returns the saved runs, newest first. */
async function renderSavedRuns() {
    let runs = [];
    try {
        runs = await loadRuns();
    } catch (error) {
        console.error('Could not load saved runs:', error); // E.g. storage is blocked.
    }
    getElement('lab-saved-section').hidden = runs.length === 0;
    getElement('lab-saved').replaceChildren(...runs.map(createSavedRunItem));
    return runs;
}

async function enterLab() {
    // Drawing the 3D scene behind the page would disturb the timing.
    setRenderingEnabled(false);
    const [latest] = await renderSavedRuns();
    if (latest && getShownRunId() === null && !worker) showRun(latest);
}

function leaveLab() {
    setRenderingEnabled(true);
    if (!worker) return;
    stopWorker();
    showToast('Benchmark cancelled.');
}

export function initLab() {
    renderOptions();
    initLabResults();
    registerView('lab', { element: getElement('view-lab'), onEnter: enterLab, onLeave: leaveLab });
    form.addEventListener('submit', startBenchmark);
    cancelButton.addEventListener('click', stopWorker);
}
