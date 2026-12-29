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
/** Where the blend between two tile centers starts. At 0.5, it would be a hard edge. */
const COLOR_BLEND_START = 0.38; // Clear borders
const HEIGHT_BLEND_START = 0.3; // Gentle slopes. Below 0.3, they cut off the flat markers.

const perlin = new ImprovedNoise();
/** From -1 to 1, about 0 on average. The offsets avoid whole numbers, where the noise is always 0. */
const noise = (x, z, frequency, seed) => perlin.noise(x * frequency + 0.37, seed + 0.5, z * frequency + 0.71);

/** Blends the four tiles around a position, given in tiles: a whole number is the center of a tile. */
function blendTiles(grid, u, v, blendStart, addTile) {
    const column = Math.floor(u);
    const row = Math.floor(v);
    const right = smoothstep(u - column, blendStart, 1 - blendStart);
    const below = smoothstep(v - row, blendStart, 1 - blendStart);
    const getTerrain = (r, c) => grid[clamp(r, 0, GRID_SIZE - 1)][clamp(c, 0, GRID_SIZE - 1)];

    addTile(getTerrain(row, column), (1 - right) * (1 - below));
    addTile(getTerrain(row, column + 1), right * (1 - below));
    addTile(getTerrain(row + 1, column), (1 - right) * below);
    addTile(getTerrain(row + 1, column + 1), right * below);
}

/**
 * The ground at a world position.
 *
 * @param {number[][]} grid
 * @returns {{ height: number, weights: [number, number, number] }} Shares of crust, crater
 *     and sand, which add up to 1.
 */
export function sampleGround(grid, x, z) {
    const u = x + HALF_BOARD - 0.5 + noise(x, z, 1.7, 3) * BORDER_WOBBLE;
    const v = z + HALF_BOARD - 0.5 + noise(x, z, 1.7, 9) * BORDER_WOBBLE;

    const weights = [0, 0, 0];
    blendTiles(grid, u, v, COLOR_BLEND_START, (terrain, share) => {
        weights[terrain === TERRAIN.CRATER ? 1 : terrain === TERRAIN.SAND ? 2 : 0] += share;
    });
    let height = 0;
    blendTiles(grid, u, v, HEIGHT_BLEND_START, (terrain, share) => { height += getSurfaceHeight(terrain) * share; });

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
