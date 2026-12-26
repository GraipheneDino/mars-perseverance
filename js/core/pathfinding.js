import { createRandomSeed } from './random.js';
import { engine, loadSpace, readOutput } from './wasm.js';

/** @typedef {import('./position.js').Position} Position */
/** @typedef {import('./wasm.js').SearchSpace} SearchSpace */
/** @typedef {'astar'|'dijkstra'|'greedy'|'bfs'|'dfs'|'random'} Algorithm */

/**
 * @typedef {object} SearchMetrics Machine-independent measures of the work done.
 * @property {number} evaluated Tiles expanded, including the start and the end.
 * @property {number} generated Entries added to the frontier. A tile counts again each time a
 *     cheaper way to it is found.
 * @property {number} peakFrontier Largest number of entries waiting in the frontier.
 * @property {number} peakMemory Largest number of records held: frontier entries plus every
 *     tile discovered so far, which the search must remember to rebuild the path.
 */

/**
 * @typedef {SearchMetrics & { path: Position[], cost: number, visitedOrder: Position[] }} SearchResult
 *     `path` is empty and `cost` is Infinity if the end is unreachable. `visitedOrder` lists the
 *     expanded tiles without the start and end.
 */

/** @type {Algorithm[]} In the order of `Algorithm` in `engine/src/search.rs`. */
export const ALGORITHMS = ['astar', 'dijkstra', 'greedy', 'bfs', 'dfs', 'random'];

/** The number by which the engine knows an algorithm. */
export function getAlgorithmIndex(algorithm) {
    const index = ALGORITHMS.indexOf(algorithm);
    if (index === -1) throw new Error(`Unknown algorithm: ${algorithm}`);
    return index;
}

/**
 * Converts a grid into the form that the engine works on. Tiles are numbered row by row.
 * @returns {SearchSpace}
 */
export function createSearchSpace(grid) {
    return { rows: grid.length, cols: grid[0].length, costs: Uint16Array.from(grid.flat()) };
}

export function toTile({ r, c }, { cols }) {
    return r * cols + c;
}

export function toPositions(tiles, { cols }) {
    return Array.from(tiles, (tile) => ({ r: Math.floor(tile / cols), c: tile % cols }));
}

/** Searches without returning anything. Benchmarks time this function. */
export function runSearch(space, start, end, algorithm, seed) {
    loadSpace(space);
    engine.run_search(start, end, getAlgorithmIndex(algorithm), seed);
}

/** Like `findPath`, but with tile numbers instead of positions. */
export function searchTiles(space, start, end, algorithm, seed) {
    loadSpace(space);
    return readOutput(engine.find_path(start, end, getAlgorithmIndex(algorithm), seed));
}

/**
 * Searches a grid of any size for a path.
 *
 * @param {Position} start
 * @param {Position} end
 * @param {number[][]} grid
 * @param {Algorithm} algorithm
 * @param {object} [options]
 * @param {number} [options.seed] Determines the choices of the `random` algorithm.
 * @returns {SearchResult}
 */
export function findPath(start, end, grid, algorithm, { seed = createRandomSeed() } = {}) {
    const space = createSearchSpace(grid);
    const { path, cost, visited, metrics } =
        searchTiles(space, toTile(start, space), toTile(end, space), algorithm, seed);

    return { path: toPositions(path, space), cost, visitedOrder: toPositions(visited, space), ...metrics };
}
