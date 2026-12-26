import { createSearchSpace, getAlgorithmIndex, toPositions, toTile } from './pathfinding.js';
import { createRandomSeed } from './random.js';
import { engine, loadBatteries, loadSpace, NO_TILE, readOutput } from './wasm.js';

/** @typedef {import('./position.js').Position} Position */

/**
 * @typedef {object} Level
 * @property {number|'custom'} id
 * @property {string} title
 * @property {string} desc
 * @property {number[][]} grid
 * @property {Position} start
 * @property {Position} end
 * @property {Position|null} [waypoint] Mandatory Science Core.
 * @property {Position[]} [batteries] Optional pickups.
 */

/**
 * Prepares a level for planning, with tile numbers instead of positions. `run` plans without
 * returning the plan, so that benchmarks can time it. `solve` returns it.
 *
 * @param {Level} level
 */
export function createPlanner(level) {
    const space = createSearchSpace(level.grid);
    const start = toTile(level.start, space);
    const end = toTile(level.end, space);
    const waypoint = level.waypoint ? toTile(level.waypoint, space) : NO_TILE;
    const batteries = (level.batteries ?? []).map((battery) => toTile(battery, space));

    function run(algorithm, seed) {
        loadSpace(space);
        loadBatteries(batteries);
        return engine.plan_route(start, end, waypoint, getAlgorithmIndex(algorithm), seed);
    }

    return {
        space, start, end, batteries,
        waypoint: level.waypoint ? waypoint : null,
        run,
        solve: (algorithm, seed) => readOutput(run(algorithm, seed))
    };
}

/**
 * Plans the AI's route through a level: tries every subset of batteries, in every order
 * together with the waypoint, and keeps the cheapest complete route. The route never crosses
 * itself (the player's can't either).
 *
 * @param {Level} level
 * @param {import('./pathfinding.js').Algorithm} algorithm
 * @param {object} [options]
 * @param {number} [options.seed] Determines the choices of the `random` algorithm.
 * @returns {{ path: Position[], cost: number, visitedOrder: Position[],
 *     stats: import('./pathfinding.js').SearchMetrics & { timeMs: number } }}
 *     `cost` is Infinity if no route exists. `stats` covers every combination tried, not only
 *     the winner: `evaluated` and `generated` are totals, the peaks are of the largest search.
 */
export function planRoute(level, algorithm, { seed = createRandomSeed() } = {}) {
    const { space, run, solve } = createPlanner(level);
    // Browsers compile the engine's functions on first use, which would take most of the time.
    run(algorithm, seed);

    const startTime = performance.now();
    const { path, cost, visited, metrics } = solve(algorithm, seed);
    const timeMs = performance.now() - startTime;

    return {
        path: toPositions(path, space),
        cost,
        visitedOrder: toPositions(visited, space),
        stats: { ...metrics, timeMs }
    };
}
