import { TERRAIN } from '../config.js';
import { PriorityQueue } from './priority-queue.js';

/** @typedef {import('./position.js').Position} Position */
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

/** Priority of a tile, given its cost from the start and its estimated distance to the end. */
const PRIORITY_FUNCTIONS = {
    astar: (cost, heuristic) => cost + heuristic,
    dijkstra: (cost) => cost,
    greedy: (_cost, heuristic) => heuristic,
    random: (_cost, _heuristic, random) => random()
};

/** @type {Algorithm[]} */
export const ALGORITHMS = ['astar', 'dijkstra', 'greedy', 'bfs', 'dfs', 'random'];

/** The frontier's removal order is what distinguishes one search algorithm from another. */
function createFrontier(algorithm) {
    if (algorithm in PRIORITY_FUNCTIONS) {
        const queue = new PriorityQueue();
        return {
            get size() { return queue.size; },
            push: (node, priority) => queue.enqueue(node, priority),
            pop: () => queue.dequeue()
        };
    }

    const nodes = [];
    if (algorithm === 'dfs') {
        return {
            get size() { return nodes.length; },
            push: (node) => nodes.push(node),
            pop: () => nodes.pop()
        };
    }
    if (algorithm === 'bfs') {
        let head = 0; // Array.shift would take time proportional to the queue's length.
        return {
            get size() { return nodes.length - head; },
            push: (node) => nodes.push(node),
            pop: () => nodes[head++]
        };
    }
    throw new Error(`Unknown algorithm: ${algorithm}`);
}

/** Flattens a grid into the form that `search` works on. Tiles are numbered row by row. */
export function createSearchSpace(grid) {
    return { rows: grid.length, cols: grid[0].length, costs: Float64Array.from(grid.flat()) };
}

/**
 * The search itself, without converting its result to positions. Benchmarks time this function.
 *
 * @param {ReturnType<typeof createSearchSpace>} space
 * @param {number} start Tile number.
 * @param {number} end Tile number.
 * @param {Algorithm} algorithm
 * @param {object} [options]
 * @param {Uint8Array} [options.blocked] Marks tiles that the path may not enter.
 * @param {import('./random.js').Random} [options.random] Used by the `random` algorithm.
 * @returns {SearchMetrics & { isFound: boolean, parents: Int32Array, order: number[] }}
 */
export function search({ rows, cols, costs }, start, end, algorithm, { blocked, random = Math.random } = {}) {
    const getPriority = PRIORITY_FUNCTIONS[algorithm];
    const frontier = createFrontier(algorithm);
    const costSoFar = new Float64Array(costs.length).fill(Infinity);
    const parents = new Int32Array(costs.length).fill(-1);
    const isExpanded = new Uint8Array(costs.length);
    const order = [];
    const endRow = Math.floor(end / cols);
    const endCol = end % cols;

    let discovered = 0;
    let generated = 0;
    let peakFrontier = 0;
    let peakMemory = 0;

    function visit(node, row, col, parent, cost) {
        const isDiscovered = costSoFar[node] !== Infinity;
        const isImprovement = getPriority !== undefined && cost < costSoFar[node];
        if (isDiscovered && !isImprovement) return;

        if (!isDiscovered) discovered++;
        costSoFar[node] = cost;
        parents[node] = parent;
        generated++;
        // Manhattan distance never overestimates, because no tile costs less than 1.
        const heuristic = Math.abs(row - endRow) + Math.abs(col - endCol);
        frontier.push(node, getPriority?.(cost, heuristic, random));
    }

    function tryMove(node, row, col, parent) {
        if (costs[node] === TERRAIN.BOULDER || blocked?.[node]) return;
        visit(node, row, col, parent, costSoFar[parent] + costs[node]);
    }

    if (!blocked?.[start]) visit(start, Math.floor(start / cols), start % cols, -1, 0);

    while (frontier.size > 0) {
        peakFrontier = Math.max(peakFrontier, frontier.size);
        peakMemory = Math.max(peakMemory, frontier.size + discovered);

        const current = frontier.pop();
        if (isExpanded[current]) continue;
        isExpanded[current] = 1;
        order.push(current);
        if (current === end) break;

        const row = Math.floor(current / cols);
        const col = current % cols;
        if (row > 0) tryMove(current - cols, row - 1, col, current);
        if (row < rows - 1) tryMove(current + cols, row + 1, col, current);
        if (col > 0) tryMove(current - 1, row, col - 1, current);
        if (col < cols - 1) tryMove(current + 1, row, col + 1, current);
    }

    return {
        isFound: isExpanded[end] === 1,
        parents,
        order,
        evaluated: order.length,
        generated,
        peakFrontier,
        peakMemory
    };
}

/**
 * Searches a grid of any size for a path.
 *
 * @param {Position} start
 * @param {Position} end
 * @param {number[][]} grid
 * @param {Algorithm} algorithm
 * @param {object} [options]
 * @param {Position[]} [options.forbidden] Tiles the path may not enter.
 * @param {import('./random.js').Random} [options.random]
 * @returns {SearchResult}
 */
export function findPath(start, end, grid, algorithm, { forbidden = [], random } = {}) {
    const space = createSearchSpace(grid);
    const toIndex = ({ r, c }) => r * space.cols + c;
    const toPosition = (index) => ({ r: Math.floor(index / space.cols), c: index % space.cols });

    const blocked = new Uint8Array(space.costs.length);
    forbidden.forEach((position) => { blocked[toIndex(position)] = 1; });

    const startIndex = toIndex(start);
    const endIndex = toIndex(end);
    const { isFound, parents, order, ...metrics } =
        search(space, startIndex, endIndex, algorithm, { blocked, random });

    const path = [];
    if (isFound) {
        for (let node = endIndex; node !== -1; node = parents[node]) path.push(node);
        path.reverse();
    }

    return {
        path: path.map(toPosition),
        cost: isFound ? path.slice(1).reduce((total, node) => total + space.costs[node], 0) : Infinity,
        visitedOrder: order.filter((node) => node !== startIndex && node !== endIndex).map(toPosition),
        ...metrics
    };
}
