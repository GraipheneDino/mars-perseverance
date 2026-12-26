import { BATTERY_BONUS } from '../config.js';
import { findPath } from './pathfinding.js';
import { isSamePosition, toKey } from './position.js';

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

export function getSubsets(items) {
    return items.reduce(
        (subsets, item) => [...subsets, ...subsets.map((subset) => [...subset, item])],
        [[]]
    );
}

export function getPermutations(items) {
    if (items.length === 0) return [[]];
    return items.flatMap((item, index) => {
        const rest = [...items.slice(0, index), ...items.slice(index + 1)];
        return getPermutations(rest).map((permutation) => [item, ...permutation]);
    });
}

/**
 * Chains one search per consecutive pair of stops. Tiles used by earlier legs are
 * forbidden to later ones, so the route never crosses itself (the player's can't either).
 * Returns null if any leg is unreachable.
 */
function planLegs(stops, grid, algorithm) {
    const route = { path: [stops[0]], visitedOrder: [], peakMemory: 0, evaluated: 0 };
    const forbidden = new Set();

    for (let i = 0; i < stops.length - 1; i++) {
        const leg = findPath(stops[i], stops[i + 1], grid, algorithm, forbidden);
        if (leg.cost === Infinity) return null;

        route.path.push(...leg.path.slice(1));
        route.visitedOrder.push(...leg.visitedOrder);
        route.peakMemory = Math.max(route.peakMemory, leg.peakMemory);
        route.evaluated += leg.evaluated;
        leg.path.slice(0, -1).forEach((node) => forbidden.add(toKey(node)));
    }

    return route;
}

function getRouteCost(path, { grid, batteries = [] }) {
    const terrainCost = path.slice(1).reduce((total, { r, c }) => total + grid[r][c], 0);
    const collected = batteries.filter((battery) => path.some((node) => isSamePosition(node, battery)));
    return terrainCost - collected.length * BATTERY_BONUS;
}

function removeDuplicates(nodes) {
    return [...new Map(nodes.map((node) => [toKey(node), node])).values()];
}

/**
 * Plans the AI's route through a level: tries every subset of batteries, in every order
 * together with the waypoint, and keeps the cheapest complete route.
 *
 * @param {Level} level
 * @param {import('./pathfinding.js').Algorithm} algorithm
 * @returns {{ path: Position[], cost: number, visitedOrder: Position[],
 *     stats: { time: string, memory: number, evaluated: number } }}
 *     `cost` is Infinity if no route exists.
 */
export function planRoute(level, algorithm) {
    const startTime = performance.now();
    const mandatoryStops = level.waypoint ? [level.waypoint] : [];

    let best = null;
    let bestCost = Infinity;

    for (const batteries of getSubsets(level.batteries ?? [])) {
        for (const stops of getPermutations([...mandatoryStops, ...batteries])) {
            const route = planLegs([level.start, ...stops, level.end], level.grid, algorithm);
            if (!route) continue;

            const cost = getRouteCost(route.path, level);
            if (cost < bestCost) {
                best = route;
                bestCost = cost;
            }
        }
    }

    return {
        path: best?.path ?? [],
        cost: bestCost,
        visitedOrder: removeDuplicates(best?.visitedOrder ?? []),
        stats: {
            time: (performance.now() - startTime).toFixed(2),
            memory: best?.peakMemory ?? 0,
            evaluated: best?.evaluated ?? 0
        }
    };
}
