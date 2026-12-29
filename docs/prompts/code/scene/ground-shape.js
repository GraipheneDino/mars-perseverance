import { MathUtils } from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { GRID_SIZE, TERRAIN } from '../config.js';
import { TERRAIN_HEIGHTS, TILE_SURFACE } from './coordinates.js';

const { clamp, smoothstep } = MathUtils;
const HALF_BOARD = GRID_SIZE / 2;

/** The same heights that place the rover and the markers. Boulders stand on crust. */
const getSurfaceHeight = (terrain) => (
    TERRAIN_HEIGHTS[terrain === TERRAIN.BOULDER ? TERRAIN.CRUST : terrain] + TILE_SURFACE
);
const PLAIN_HEIGHT = 0.38;

const BORDER_WOBBLE = 0.12; // Tiles. Bends the borders between terrains; above 0.2 they become misleading.
const BORDER_START = 0.38; // The blend between two tiles covers the middle 24% between their centers.

const perlin = new ImprovedNoise();
/** From -1 to 1, about 0 on average. The offsets avoid whole numbers, where the noise is always 0. */
const noise = (x, z, frequency, seed) => perlin.noise(x * frequency + 0.37, seed + 0.5, z * frequency + 0.71);

/**
 * The ground at a world position.
 *
 * @param {number[][]} grid
 * @returns {{ height: number, weights: [number, number, number] }} Shares of crust, crater
 *     and sand, which add up to 1.
 */
export function sampleGround(grid, x, z) {
    // In tiles: a whole number is the center of a tile.
    const u = x + HALF_BOARD - 0.5 + noise(x, z, 1.7, 3) * BORDER_WOBBLE;
    const v = z + HALF_BOARD - 0.5 + noise(x, z, 1.7, 9) * BORDER_WOBBLE;
    const column = Math.floor(u);
    const row = Math.floor(v);
    const right = smoothstep(u - column, BORDER_START, 1 - BORDER_START);
    const below = smoothstep(v - row, BORDER_START, 1 - BORDER_START);

    const weights = [0, 0, 0];
    let height = 0;
    const addTile = (r, c, share) => {
        const terrain = grid[clamp(r, 0, GRID_SIZE - 1)][clamp(c, 0, GRID_SIZE - 1)];
        weights[terrain === TERRAIN.CRATER ? 1 : terrain === TERRAIN.SAND ? 2 : 0] += share;
        height += getSurfaceHeight(terrain) * share;
    };
    addTile(row, column, (1 - right) * (1 - below));
    addTile(row, column + 1, right * (1 - below));
    addTile(row + 1, column, (1 - right) * below);
    addTile(row + 1, column + 1, right * below);

    // From 0 on the board to 1 on the plain. It ends inside PLAIN_RADIUS.inner, even at the corners.
    const outside = smoothstep(Math.max(Math.abs(x), Math.abs(z)), HALF_BOARD, HALF_BOARD + 0.6);
    weights[0] = MathUtils.lerp(weights[0], 1, outside);
    weights[1] *= 1 - outside;
    weights[2] *= 1 - outside;
    height = MathUtils.lerp(height, PLAIN_HEIGHT, outside);

    // Small relief. On the board it stays under 0.05, so that markers can float just above it.
    const [crust, crater, sand] = weights;
    height += noise(x, z, 2.3, 1) * 0.03 * crust;
    height += noise(x, z, 9, 2) * 0.012 * (crust + crater);
    height += Math.sin((x * 0.8 + z + noise(x, z, 1, 4) * 0.6) * 24) * 0.007 * sand;

    const distance = Math.hypot(x, z);
    height += outside * smoothstep(distance, HALF_BOARD, 14)
        * (noise(x, z, 0.16, 5) * 0.5 + noise(x, z, 0.45, 6) * 0.12);

    return { height, weights };
}
