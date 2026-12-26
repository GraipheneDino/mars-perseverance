/**
 * Loads the Rust engine (`engine/`), which does the heavy computing, and exchanges data with it.
 * `engine/src/lib.rs` describes its functions.
 */

/** @typedef {{ rows: number, cols: number, costs: Uint16Array }} SearchSpace Tile costs, row by row. */

/** Stands for "no tile" in arguments and results. */
export const NO_TILE = 0xffffffff;

const OUTPUT_FIELDS = 10;

async function loadBytes() {
    const url = new URL('engine.wasm', import.meta.url);
    if (url.protocol === 'file:') {
        const { readFile } = await import('node:fs/promises');
        return readFile(url);
    }
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Could not load ${url}: HTTP ${response.status}`);
    return response.arrayBuffer();
}

const { instance } = await WebAssembly.instantiate(await loadBytes());

/** The functions exported by the engine. */
export const engine = instance.exports;

/** The space whose grid is in the engine's memory. */
let loadedSpace = null;

// The memory's buffer is replaced whenever it grows, so views on it must not be kept.
const viewNumbers = (pointer, length) => new Uint32Array(engine.memory.buffer, pointer, length);
const viewCosts = (pointer, length) => new Uint16Array(engine.memory.buffer, pointer, length);

/** Selects the grid for the next calls. Does nothing if it is selected already. */
export function loadSpace(space) {
    if (loadedSpace === space) return;
    const { rows, cols, costs } = space;
    viewCosts(engine.resize_grid(rows, cols), costs.length).set(costs);
    loadedSpace = space;
}

/** Sets the batteries for the next `plan_route`. */
export function loadBatteries(tiles) {
    viewNumbers(engine.resize_batteries(tiles.length), tiles.length).set(tiles);
}

/** @returns {{ space: SearchSpace, end: number } | null} Null if no solvable map was found. */
export function generateSpace(typeIndex, size, boulderPct, seed) {
    loadedSpace = null;
    const pointer = engine.resize_grid(size, size);
    const end = engine.generate_map(typeIndex, size, boulderPct, seed) >>> 0;
    if (end === NO_TILE) return null;

    loadedSpace = { rows: size, cols: size, costs: viewCosts(pointer, size * size).slice() };
    return { space: loadedSpace, end };
}

/** Copies a result out of the engine's memory. */
export function readOutput(pointer) {
    const [isFound, cost, evaluated, generated, peakFrontier, peakMemory, path, pathLength, visited, visitedLength] =
        viewNumbers(pointer, OUTPUT_FIELDS);
    return {
        cost: isFound ? cost | 0 : Infinity, // Batteries can make it negative.
        path: viewNumbers(path, pathLength).slice(),
        visited: viewNumbers(visited, visitedLength).slice(),
        metrics: { evaluated, generated, peakFrontier, peakMemory }
    };
}
