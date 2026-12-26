import { APP_VERSION, GRID_SIZE } from '../config.js';
import { ALGORITHMS, runSearch, searchTiles } from '../core/pathfinding.js';
import { createRandom, deriveSeed, shuffle } from '../core/random.js';
import { createPlanner } from '../core/route-planner.js';
import { LEVELS } from '../data/levels.js';
import { DEFAULT_BOULDER_PCT, GENERATED_MAP_TYPES, generateMap } from './map-generator.js';

/**
 * @typedef {object} BenchmarkConfig
 * @property {string} seed Determines every map and every random choice.
 * @property {import('../core/pathfinding.js').Algorithm[]} algorithms
 * @property {string[]} mapTypes Any of MAP_TYPES.
 * @property {number[]} sizes Side lengths of the generated maps. Campaign sectors ignore this.
 * @property {number[]} [boulderPcts] Percentages of boulders on the `random` maps.
 * @property {number} mapsPerCondition Generated maps per condition: a combination of map type, size
 *     and, for `random` maps, percentage of boulders.
 * @property {number} timingRepeats Timed batches per algorithm and map. 0 turns timing off.
 */

export const MAP_TYPES = [...GENERATED_MAP_TYPES, 'campaign'];

/** From about 40% boulders, hardly any large map is solvable. */
export const LIMITS = { size: [5, 200], boulderPct: [0, 35], mapsPerCondition: [1, 500], timingRepeats: [0, 50] };

const SCHEMA_VERSION = 2;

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

function sortUnique(numbers) {
    return [...new Set(numbers)].sort((a, b) => a - b);
}

/** Checks a config and returns it in a standard order, without duplicates. */
export function normalizeConfig({
    seed, algorithms, mapTypes, sizes, boulderPcts = [DEFAULT_BOULDER_PCT], mapsPerCondition, timingRepeats
}) {
    assertChoices('algorithms', algorithms, ALGORITHMS);
    assertChoices('mapTypes', mapTypes, MAP_TYPES);
    if (mapTypes.some((type) => type !== 'campaign') && sizes.length === 0) {
        throw new Error('Choose at least one of sizes.');
    }
    if (mapTypes.includes('random') && boulderPcts.length === 0) {
        throw new Error('Choose at least one boulder density.');
    }
    sizes.forEach((size) => assertRange('size', size));
    boulderPcts.forEach((boulderPct) => assertRange('boulderPct', boulderPct));
    assertRange('mapsPerCondition', mapsPerCondition);
    assertRange('timingRepeats', timingRepeats);

    return {
        seed: String(seed),
        algorithms: ALGORITHMS.filter((algorithm) => algorithms.includes(algorithm)),
        mapTypes: MAP_TYPES.filter((type) => mapTypes.includes(type)),
        sizes: sortUnique(sizes),
        boulderPcts: sortUnique(boulderPcts),
        mapsPerCondition,
        timingRepeats
    };
}

/** @typedef {import('./analysis.js').Condition & { mapIndex: number, mapSeed: number }} MapId */

/** @param {MapId} id */
function createGeneratedProblem(id) {
    const { mapType, size, boulderPct, mapSeed } = id;
    const searchSeed = deriveSeed(mapSeed, 'search');
    const { space, start, end } = generateMap(mapType, size, mapSeed, { boulderPct: boulderPct ?? undefined });

    return {
        ...id, space, start, end, waypoint: null, batteries: [],
        optimalCost: searchTiles(space, start, end, 'dijkstra', searchSeed).cost,
        solve: (algorithm) => searchTiles(space, start, end, algorithm, searchSeed),
        run: (algorithm) => runSearch(space, start, end, algorithm, searchSeed)
    };
}

/** @param {MapId} id */
function createCampaignProblem(id) {
    const searchSeed = deriveSeed(id.mapSeed, 'search');
    const { run, solve, ...map } = createPlanner(LEVELS.find((level) => level.id === id.mapIndex));

    return {
        ...id, ...map,
        optimalCost: solve('astar', searchSeed).cost,
        solve: (algorithm) => solve(algorithm, searchSeed),
        run: (algorithm) => run(algorithm, searchSeed)
    };
}

/**
 * One map that every algorithm solves. `solve` returns the result, `run` only does the work
 * that is timed. Both use the same seed every time, so repeats are identical.
 *
 * @param {MapId} id Fields of a benchmark record are enough to recreate its map.
 */
export function createProblem({ mapType, size, boulderPct, mapIndex, mapSeed }) {
    const id = { mapType, size, boulderPct, mapIndex, mapSeed };
    return mapType === 'campaign' ? createCampaignProblem(id) : createGeneratedProblem(id);
}

/** @returns {import('./analysis.js').Condition[]} */
function createConditions({ mapTypes, sizes, boulderPcts }) {
    return mapTypes.flatMap((mapType) => {
        if (mapType === 'campaign') return [{ mapType, size: GRID_SIZE, boulderPct: null }];
        const choices = mapType === 'random' ? boulderPcts : [null];
        return sizes.flatMap((size) => choices.map((boulderPct) => ({ mapType, size, boulderPct })));
    });
}

/** Identifies every map of a run. Maps that differ only in boulder density share their seed. */
function createMapIds(config) {
    const generatedIndices = Array.from({ length: config.mapsPerCondition }, (_, index) => index + 1);
    return createConditions(config).flatMap((condition) => {
        const { mapType, size } = condition;
        if (mapType === 'campaign') {
            return LEVELS.map(({ id }) => ({
                ...condition, mapIndex: id, mapSeed: deriveSeed(config.seed, mapType, id)
            }));
        }
        return generatedIndices.map((mapIndex) => ({
            ...condition, mapIndex, mapSeed: deriveSeed(config.seed, mapType, size, mapIndex)
        }));
    });
}

function timeBatch(run, iterations) {
    const startTime = performance.now();
    for (let i = 0; i < iterations; i++) run();
    return performance.now() - startTime;
}

/** Finds how many iterations make a batch long enough for the clock to measure. */
function findBatchSize(run) {
    let iterations = 1;
    while (timeBatch(run, iterations) < MIN_BATCH_MS) iterations *= 2;
    return iterations;
}

/** Lets the browser or Node compile and optimize the searches before anything is timed. */
function warmUp(problem, algorithms) {
    for (const algorithm of algorithms) {
        const startTime = performance.now();
        while (performance.now() - startTime < WARM_UP_MS) problem.run(algorithm);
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
    const { mapType, size, boulderPct, mapIndex, mapSeed, optimalCost } = problem;
    const { cost, path, metrics } = problem.solve(algorithm);
    const isSolved = cost !== Infinity;

    return {
        mapType, size, boulderPct, mapIndex, mapSeed, algorithm, isSolved,
        optimalCost,
        cost: isSolved ? cost : null,
        excessPct: isSolved ? ((cost - optimalCost) / optimalCost) * 100 : null,
        steps: isSolved ? path.length - 1 : null,
        ...metrics,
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
    const mapIds = shuffle(createMapIds(config), random);
    const records = [];

    mapIds.forEach((mapId, index) => {
        const problem = createProblem(mapId);
        if (timingRepeats > 0 && index === 0) warmUp(problem, algorithms);
        const timings = timingRepeats > 0 ? measureTimes(problem, algorithms, timingRepeats, random) : null;
        algorithms.forEach((algorithm) => records.push(createRecord(problem, algorithm, timings?.get(algorithm))));
        onProgress?.(index + 1, mapIds.length);
    });

    records.sort((a, b) =>
        MAP_TYPES.indexOf(a.mapType) - MAP_TYPES.indexOf(b.mapType)
        || a.size - b.size
        || a.boulderPct - b.boulderPct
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
