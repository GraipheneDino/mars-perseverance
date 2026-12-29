import * as THREE from 'three';
import { GRID_SIZE } from '../config.js';

const MAP_SIZE = 1024; // Pixels

/**
 * A canvas that lies on the board. The ground's material shows it, so drawings follow every slope.
 *
 * @returns {{ context: CanvasRenderingContext2D, texture: THREE.Texture, clear: () => void }} One unit in
 *     the context is one tile. The origin is the center of the board, as in the world. Set
 *     `texture.needsUpdate` after drawing.
 */
export function createBoardCanvas() {
    const canvas = Object.assign(document.createElement('canvas'), { width: MAP_SIZE, height: MAP_SIZE });
    const context = canvas.getContext('2d');
    context.scale(MAP_SIZE / GRID_SIZE, MAP_SIZE / GRID_SIZE);
    context.translate(GRID_SIZE / 2, GRID_SIZE / 2);

    const texture = new THREE.CanvasTexture(canvas);
    texture.flipY = false; // Down in the canvas is +z in the world.
    return {
        context,
        texture,
        clear() {
            context.clearRect(-GRID_SIZE / 2, -GRID_SIZE / 2, GRID_SIZE, GRID_SIZE);
            texture.needsUpdate = true;
        }
    };
}
