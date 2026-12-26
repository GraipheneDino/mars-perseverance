import { generateSpace } from '../core/wasm.js';

/** @typedef {'open'|'random'|'maze'|'dunes'} GeneratedMapType */

/** @type {GeneratedMapType[]} In the order of `MapType` in `engine/src/generator.rs`. */
export const GENERATED_MAP_TYPES = ['open', 'random', 'maze', 'dunes'];

/**
 * Generates a solvable square map. The same arguments always give the same map.
 *
 * Unsolvable maps are discarded and redrawn, so results describe solvable maps only.
 *
 * @param {GeneratedMapType} type
 * @param {number} size
 * @param {number} seed
 * @returns {{ space: import('../core/wasm.js').SearchSpace, start: number, end: number }}
 *     Start and end are tile numbers.
 */
export function generateMap(type, size, seed) {
    const typeIndex = GENERATED_MAP_TYPES.indexOf(type);
    if (typeIndex === -1) throw new Error(`Unknown map type: ${type}`);

    const map = generateSpace(typeIndex, size, seed);
    if (!map) throw new Error(`No solvable ${type} map found for size ${size}, seed ${seed}.`);
    return { ...map, start: 0 };
}
