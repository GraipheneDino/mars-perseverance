import { GRID_SIZE, TERRAIN } from '../config.js';
import { getManhattanDistance, toKey } from './position.js';
import { PriorityQueue } from './priority-queue.js';

/** @typedef {import('./position.js').Position} Position */
/** @typedef {'astar'|'dijkstra'|'greedy'|'bfs'|'dfs'|'random'} Algorithm */

/**
 * @typedef {object} SearchResult
 * @property {Position[]} path Tiles from start to end, or empty if unreachable.
 * @property {number} cost Total terrain cost, or Infinity if unreachable.
 * @property {Position[]} visitedOrder Explored tiles, excluding start and end.
 * @property {number} peakMemory Largest size the frontier reached.
 * @property {number} evaluated Number of tiles processed.
 */

/** Priority of a tile, given its cost from the start and its estimated distance to the end. */
const PRIORITY_FUNCTIONS = {
    dijkstra: (cost) => cost,
    astar: (cost, heuristic) => cost + heuristic,
    greedy: (_cost, heuristic) => heuristic,
    random: () => Math.random()
};

const DIRECTIONS = [
    { r: -1, c: 0 },
    { r: 1, c: 0 },
    { r: 0, c: -1 },
    { r: 0, c: 1 }
];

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

    if (algorithm !== 'bfs' && algorithm !== 'dfs') {
        throw new Error(`Unknown algorithm: ${algorithm}`);
    }

    const nodes = [];
    return {
        get size() { return nodes.length; },
        push: (node) => nodes.push(node),
        pop: () => (algorithm === 'bfs' ? nodes.shift() : nodes.pop())
    };
}

function getNeighbors({ r, c }, grid) {
    return DIRECTIONS
        .map((direction) => ({ r: r + direction.r, c: c + direction.c }))
        .filter((node) => node.r >= 0 && node.r < GRID_SIZE && node.c >= 0 && node.c < GRID_SIZE)
        .filter((node) => grid[node.r][node.c] !== TERRAIN.BOULDER);
}

function reconstructPath(end, cameFrom) {
    const path = [];
    for (let node = end; node; node = cameFrom.get(toKey(node))) path.push(node);
    return path.reverse();
}

/**
 * Searches the grid for a path using the given algorithm.
 *
 * @param {Position} start
 * @param {Position} end
 * @param {number[][]} grid
 * @param {Algorithm} algorithm
 * @param {Set<string>} [forbidden] Keys of tiles the path may not enter.
 * @returns {SearchResult}
 */
export function findPath(start, end, grid, algorithm, forbidden = new Set()) {
    const startKey = toKey(start);
    const endKey = toKey(end);
    const visitedOrder = [];

    if (forbidden.has(startKey)) {
        return { path: [], cost: Infinity, visitedOrder, peakMemory: 0, evaluated: 0 };
    }

    const getPriority = PRIORITY_FUNCTIONS[algorithm];
    const frontier = createFrontier(algorithm);
    const costSoFar = new Map([[startKey, 0]]);
    const cameFrom = new Map([[startKey, null]]);
    const processed = new Set();
    let peakMemory = 0;

    frontier.push(start, 0);

    while (frontier.size > 0) {
        peakMemory = Math.max(peakMemory, frontier.size);

        const current = frontier.pop();
        const currentKey = toKey(current);
        if (processed.has(currentKey)) continue;
        processed.add(currentKey);

        // BFS and DFS stop at the goal. Prioritized searches run until the frontier is empty.
        if (currentKey === endKey && !getPriority) break;
        if (currentKey !== startKey && currentKey !== endKey) visitedOrder.push(current);

        for (const next of getNeighbors(current, grid)) {
            const nextKey = toKey(next);
            if (forbidden.has(nextKey)) continue;

            const nextCost = costSoFar.get(currentKey) + grid[next.r][next.c];
            const isDiscovered = costSoFar.has(nextKey);
            const isImprovement = Boolean(getPriority) && nextCost < costSoFar.get(nextKey);
            if (isDiscovered && !isImprovement) continue;

            costSoFar.set(nextKey, nextCost);
            cameFrom.set(nextKey, current);
            frontier.push(next, getPriority?.(nextCost, getManhattanDistance(next, end)));
        }
    }

    const isReachable = costSoFar.has(endKey);
    return {
        path: isReachable ? reconstructPath(end, cameFrom) : [],
        cost: isReachable ? costSoFar.get(endKey) : Infinity,
        visitedOrder,
        peakMemory,
        evaluated: processed.size
    };
}
