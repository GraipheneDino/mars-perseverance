import * as THREE from 'three';
import { GRID_SIZE, TERRAIN } from '../config.js';

/** Centers the grid on the world origin. Tiles are one unit wide. */
const GRID_OFFSET = -(GRID_SIZE - 1) / 2;

export const TERRAIN_HEIGHTS = {
    [TERRAIN.CRUST]: 0,
    [TERRAIN.CRATER]: -0.15,
    [TERRAIN.SAND]: 0.15,
    [TERRAIN.BOULDER]: 0.5
};

/** Distance from a tile's origin to its top surface. */
export const TILE_SURFACE = 0.5;

/**
 * World position of a tile.
 *
 * @param {import('../core/position.js').Position} tile
 * @param {number} terrain Terrain type, which determines the height.
 * @param {number} [lift] Extra height above the tile's origin.
 */
export function getWorldPosition({ r, c }, terrain, lift = 0) {
    return new THREE.Vector3(c + GRID_OFFSET, TERRAIN_HEIGHTS[terrain] + lift, r + GRID_OFFSET);
}
