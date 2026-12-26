import { TERRAIN } from '../config.js';
import { createSearchSpace, search } from '../core/pathfinding.js';
import { createRandom } from '../core/random.js';

/** @typedef {'open'|'random'|'maze'|'dunes'} GeneratedMapType */

const { CRUST, CRATER, SAND, BOULDER } = TERRAIN;
const MAX_ATTEMPTS = 1000;

/** Chance of opening an extra wall in a maze, which creates alternative routes. */
const MAZE_LOOP_CHANCE = 0.1;

/** Picks a terrain from [terrain, probability] pairs that add up to 1. */
function pickTerrain(random, distribution) {
    let value = random();
    for (const [terrain, probability] of distribution) {
        if (value < probability) return terrain;
        value -= probability;
    }
    return distribution[0][0];
}

function fillGrid(size, getTerrain) {
    return Array.from({ length: size }, () => Array.from({ length: size }, getTerrain));
}

function generateOpen(size, random) {
    return fillGrid(size, () => pickTerrain(random, [[CRUST, 0.85], [CRATER, 0.1], [SAND, 0.05]]));
}

function generateRandom(size, random) {
    const distribution = [[BOULDER, 0.25], [CRUST, 0.45], [CRATER, 0.15], [SAND, 0.15]];
    return fillGrid(size, () => pickTerrain(random, distribution));
}

/** Rooms sit on even rows and columns. Depth-first carving connects them all. */
function generateMaze(size, random) {
    const grid = fillGrid(size, () => BOULDER);
    const pickFloor = () => pickTerrain(random, [[CRUST, 0.7], [CRATER, 0.2], [SAND, 0.1]]);
    const directions = [[-2, 0], [2, 0], [0, -2], [0, 2]];
    const isInside = (r, c) => r >= 0 && r < size && c >= 0 && c < size;

    grid[0][0] = CRUST;
    const stack = [[0, 0]];
    while (stack.length > 0) {
        const [r, c] = stack.at(-1);
        const options = directions.filter(([dr, dc]) =>
            isInside(r + dr, c + dc) && grid[r + dr][c + dc] === BOULDER);
        if (options.length === 0) {
            stack.pop();
            continue;
        }
        const [dr, dc] = options[Math.floor(random() * options.length)];
        grid[r + dr / 2][c + dc / 2] = pickFloor();
        grid[r + dr][c + dc] = pickFloor();
        stack.push([r + dr, c + dc]);
    }

    for (let r = 0; r < size; r += 2) {
        for (let c = 0; c < size; c += 2) {
            for (const [dr, dc] of [[0, 1], [1, 0]]) {
                const joinsRooms = isInside(r + 2 * dr, c + 2 * dc);
                if (joinsRooms && grid[r + dr][c + dc] === BOULDER && random() < MAZE_LOOP_CHANCE) {
                    grid[r + dr][c + dc] = pickFloor();
                }
            }
        }
    }
    return grid;
}

/** Round dunes with a sand core and a crater rim, on crust with a few boulders. */
function generateDunes(size, random) {
    const grid = fillGrid(size, () => pickTerrain(random, [[CRUST, 0.95], [BOULDER, 0.05]]));
    const duneCount = Math.round((size * size) / 25);
    const maxRadius = Math.max(2, size / 10);

    for (let i = 0; i < duneCount; i++) {
        const row = Math.floor(random() * size);
        const col = Math.floor(random() * size);
        const radius = 1 + random() * (maxRadius - 1);
        const reach = Math.ceil(radius);
        for (let r = Math.max(0, row - reach); r <= Math.min(size - 1, row + reach); r++) {
            for (let c = Math.max(0, col - reach); c <= Math.min(size - 1, col + reach); c++) {
                const distance = (r - row) ** 2 + (c - col) ** 2;
                if (distance > radius ** 2 || grid[r][c] === BOULDER) continue;
                if (distance <= (radius * 0.7) ** 2) grid[r][c] = SAND;
                else if (grid[r][c] !== SAND) grid[r][c] = CRATER;
            }
        }
    }
    return grid;
}

const GENERATORS = { open: generateOpen, random: generateRandom, maze: generateMaze, dunes: generateDunes };

/** @type {GeneratedMapType[]} */
export const GENERATED_MAP_TYPES = Object.keys(GENERATORS);

/**
 * Generates a solvable square map. The same arguments always give the same map.
 *
 * Unsolvable maps are discarded and redrawn, so results describe solvable maps only.
 *
 * @param {GeneratedMapType} type
 * @param {number} size
 * @param {number} seed
 */
export function generateMap(type, size, seed) {
    const random = createRandom(seed);
    const start = { r: 0, c: 0 };
    // A maze has rooms on even rows and columns only.
    const last = type === 'maze' ? size - 1 - ((size - 1) % 2) : size - 1;
    const end = { r: last, c: last };

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const grid = GENERATORS[type](size, random);
        grid[start.r][start.c] = CRUST;
        grid[end.r][end.c] = CRUST;
        const { isFound } = search(createSearchSpace(grid), 0, end.r * size + end.c, 'bfs');
        if (isFound) return { grid, start, end };
    }
    throw new Error(`No solvable ${type} map found for size ${size}, seed ${seed}.`);
}
