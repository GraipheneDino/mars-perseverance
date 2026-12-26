import { APP_VERSION, GRID_SIZE } from '../config.js';
import { ALGORITHMS, createSearchSpace, findPath, search } from '../core/pathfinding.js';
import { createRandom, deriveSeed, shuffle } from '../core/random.js';
import { planRoute } from '../core/route-planner.js';
import { LEVELS } from '../data/levels.js';
import { GENERATED_MAP_TYPES, generateMap } from './map-generator.js';

/**
 * @typedef {object} BenchmarkConfig
 * @property {string} seed Determines every map and every random choice.
 * @property {import('../core/pathfinding.js').Algorithm[]} algorithms
 * @property {string[]} mapTypes Any of MAP_TYPES.
 * @property {number[]} sizes Side lengths of the generated maps. Campaign sectors ignore this.
 * @property {number} mapsPerCondition Generated maps per combination of map type and size.
 * @property {number} timingRepeats Timed batches per algorithm and map. 0 turns timing off.
 */

export const MAP_TYPES = [...GENERATED_MAP_TYPES, 'campaign'];
export const LIMITS = { size: [5, 200], mapsPerCondition: [1, 500], timingRepeats: [0, 50] };

const SCHEMA_VERSION = 1;

/** Browsers round clocks to as much as 0.1 ms, so fast searches are timed in batches. */
const MIN_BATCH_MS = 2;
const WARM_UP_MS = 50;

function assertRange(name, value) {
    const [min, max] = LIMITS[name];
    if (!Number.isInteger(value) || value < min || value > max) {
        throw new Error(`${name} must be a whole number from ${min} to ${max}.`);
    }
}

function assertChoices(name, values, allowed) {
    if (values.length === 0) throw new Error(`Choose at least one of ${name}.`);
    const unknown = values.find((value) => !allowed.includes(value));
    if (unknown !== undefined) throw new Error(`Unknown value in ${name}: ${unknown}`);
}

/** Checks a config and returns it in a standard order, without duplicates. */
export function normalizeConfig({ seed, algorithms, mapTypes, sizes, mapsPerCondition, timingRepeats }) {
    assertChoices('algorithms', algorithms, ALGORITHMS);
    assertChoices('mapTypes', mapTypes, MAP_TYPES);
    if (mapTypes.some((type) => type !== 'campaign') && sizes.length === 0) {
        throw new Error('Choose at least one of sizes.');
    }
    sizes.forEach((size) => assertRange('size', size));
    assertRange('mapsPerCondition', mapsPerCondition);
    assertRange('timingRepeats', timingRepeats);

    return {
        seed: String(seed),
        algorithms: ALGORITHMS.filter((algorithm) => algorithms.includes(algorithm)),
        mapTypes: MAP_TYPES.filter((type) => mapTypes.includes(type)),
        sizes: [...new Set(sizes)].sort((a, b) => a - b),
        mapsPerCondition,
        timingRepeats
    };
}

/**
 * One map that every algorithm solves. `solve` returns the metrics, `run` only does the work
 * that is timed. Both restart the random generator, so repeats are identical.
 */
function createGeneratedProblem(seed, mapType, size, mapIndex) {
    const mapSeed = deriveSeed(seed, mapType, size, mapIndex);
    const { grid, start, end } = generateMap(mapType, size, mapSeed);
    const space = createSearchSpace(grid);
    const startIndex = start.r * size + start.c;
    const endIndex = end.r * size + end.c;
    const createSearchRandom = () => createRandom(deriveSeed(mapSeed, 'search'));

    return {
        mapType, size, mapIndex, mapSeed,
        optimalCost: findPath(start, end, grid, 'dijkstra').cost,
        solve: (algorithm) => findPath(start, end, grid, algorithm, { random: createSearchRandom() }),
        run: (algorithm) => search(space, startIndex, endIndex, algorithm, { random: createSearchRandom() }).evaluated
    };
}

function createCampaignProblem(seed, level) {
    const mapSeed = deriveSeed(seed, 'campaign', level.id);
    const plan = (algorithm) => planRoute(level, algorithm, { random: createRandom(deriveSeed(mapSeed, 'search')) });

    return {
        mapType: 'campaign', size: GRID_SIZE, mapIndex: level.id, mapSeed,
        optimalCost: plan('astar').cost,
        solve: (algorithm) => {
            const { path, cost, stats } = plan(algorithm);
            return { path, cost, ...stats };
        },
        run: (algorithm) => plan(algorithm).stats.evaluated
    };
}

function createProblemFactories({ seed, mapTypes, sizes, mapsPerCondition }) {
    return mapTypes.flatMap((mapType) => {
        if (mapType === 'campaign') return LEVELS.map((level) => () => createCampaignProblem(seed, level));
        return sizes.flatMap((size) => Array.from({ length: mapsPerCondition }, (_, index) =>
            () => createGeneratedProblem(seed, mapType, size, index + 1)));
    });
}

/** Receives a value from every timed call, so the engine cannot skip the work as unused. */
let sink = 0;

function timeBatch(run, iterations) {
    const startTime = performance.now();
    for (let i = 0; i < iterations; i++) sink += run();
    return performance.now() - startTime;
}

/** Finds how many iterations make a batch long enough for the clock to measure. */
function findBatchSize(run) {
    let iterations = 1;
    while (timeBatch(run, iterations) < MIN_BATCH_MS) iterations *= 2;
    return iterations;
}

/** Lets the JavaScript engine compile and optimize the searches before anything is timed. */
function warmUp(problem, algorithms) {
    for (const algorithm of algorithms) {
        const startTime = performance.now();
        while (performance.now() - startTime < WARM_UP_MS) sink += problem.run(algorithm);
    }
}

function getMedian(values) {
    const sorted = [...values].sort((a, b) => a - b);
    const middle = sorted.length >> 1;
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * Times every algorithm on one map. Each round runs all of them once, in a new random order,
 * so that slow drifts (heat, other programs) affect all algorithms alike.
 */
function measureTimes(problem, algorithms, repeats, random) {
    const runs = new Map(algorithms.map((algorithm) => {
        const run = () => problem.run(algorithm);
        return [algorithm, { run, batchSize: findBatchSize(run), samples: [] }];
    }));

    for (let round = 0; round < repeats; round++) {
        for (const algorithm of shuffle(algorithms, random)) {
            const { run, batchSize, samples } = runs.get(algorithm);
            samples.push(timeBatch(run, batchSize) / batchSize);
        }
    }
    return runs;
}

function createRecord(problem, algorithm, timing) {
    const { mapType, size, mapIndex, mapSeed, optimalCost } = problem;
    const result = problem.solve(algorithm);
    const isSolved = result.cost !== Infinity;

    return {
        mapType, size, mapIndex, mapSeed, algorithm, isSolved,
        optimalCost,
        cost: isSolved ? result.cost : null,
        excessPct: isSolved ? ((result.cost - optimalCost) / optimalCost) * 100 : null,
        steps: isSolved ? result.path.length - 1 : null,
        evaluated: result.evaluated,
        generated: result.generated,
        peakFrontier: result.peakFrontier,
        peakMemory: result.peakMemory,
        timeMs: timing ? getMedian(timing.samples) : null,
        timeMinMs: timing ? Math.min(...timing.samples) : null,
        timeMaxMs: timing ? Math.max(...timing.samples) : null,
        timeBatchSize: timing ? timing.batchSize : null
    };
}

/** Smallest step the clock can show, in milliseconds. */
function measureClockResolution() {
    let smallest = Infinity;
    for (let i = 0; i < 20; i++) {
        const startTime = performance.now();
        let now = startTime;
        while (now === startTime) now = performance.now();
        smallest = Math.min(smallest, now - startTime);
    }
    return smallest;
}

/**
 * Runs every algorithm on every map. With the same config, everything except the times is
 * identical on any machine.
 *
 * @param {BenchmarkConfig} userConfig
 * @param {object} [options]
 * @param {object} [options.environment] Description of the machine, stored with the results.
 * @param {(done: number, total: number) => void} [options.onProgress] Called after each map.
 */
export function runBenchmark(userConfig, { environment = {}, onProgress } = {}) {
    const config = normalizeConfig(userConfig);
    const { algorithms, timingRepeats, seed } = config;
    const startedAt = new Date();
    const startTime = performance.now();
    const random = createRandom(deriveSeed(seed, 'order'));

    // Shuffled, so that a slow moment does not hit a single map type or size.
    const factories = shuffle(createProblemFactories(config), random);
    const records = [];

    factories.forEach((createProblem, index) => {
        const problem = createProblem();
        if (timingRepeats > 0 && index === 0) warmUp(problem, algorithms);
        const timings = timingRepeats > 0 ? measureTimes(problem, algorithms, timingRepeats, random) : null;
        algorithms.forEach((algorithm) => records.push(createRecord(problem, algorithm, timings?.get(algorithm))));
        onProgress?.(index + 1, factories.length);
    });

    records.sort((a, b) =>
        MAP_TYPES.indexOf(a.mapType) - MAP_TYPES.indexOf(b.mapType)
        || a.size - b.size
        || a.mapIndex - b.mapIndex
        || ALGORITHMS.indexOf(a.algorithm) - ALGORITHMS.indexOf(b.algorithm));

    return {
        schemaVersion: SCHEMA_VERSION,
        appVersion: APP_VERSION,
        id: startedAt.toISOString(),
        durationMs: Math.round(performance.now() - startTime),
        config,
        environment: { ...environment, clockResolutionMs: measureClockResolution() },
        records
    };
}
