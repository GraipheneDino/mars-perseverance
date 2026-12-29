import * as THREE from 'three';
import { GRID_SIZE, TERRAIN } from '../config.js';

const MAP_SIZE = 1024; // Pixels
const TRACK_WIDTH = 0.09; // Tiles
const TREAD_PATTERN = [0.05, 0.03]; // Print and gap, in tiles
const DEPTH = { [TERRAIN.SAND]: 0.85, [TERRAIN.CRATER]: 1, [TERRAIN.CRUST]: 0.75 };

const canvas = Object.assign(document.createElement('canvas'), { width: MAP_SIZE, height: MAP_SIZE });
const context = canvas.getContext('2d');
context.scale(MAP_SIZE / GRID_SIZE, MAP_SIZE / GRID_SIZE); // 1 unit is 1 tile.
context.translate(GRID_SIZE / 2, GRID_SIZE / 2); // The origin is the center of the board, as in the world.
context.lineWidth = TRACK_WIDTH;
context.setLineDash(TREAD_PATTERN);

let isEmpty = true;

/** Its alpha is the depth of the wheel tracks on the board. The ground's material reads it. */
export const trackMap = new THREE.CanvasTexture(canvas);
trackMap.flipY = false; // Down in the canvas is +z in the world.

/**
 * Adds a piece of track for one wheel.
 *
 * @param {{ x: number, z: number }} from
 * @param {{ x: number, z: number }} to
 * @param {number} terrain
 * @param {number} distance Driven so far, which keeps the tread pattern continuous.
 */
export function drawTrack(from, to, terrain, distance) {
    context.strokeStyle = `rgb(0 0 0 / ${DEPTH[terrain]})`;
    context.lineDashOffset = distance;
    context.beginPath();
    context.moveTo(from.x, from.z);
    context.lineTo(to.x, to.z);
    context.stroke();
    trackMap.needsUpdate = true;
    isEmpty = false;
}

export function clearTracks() {
    if (isEmpty) return;
    context.clearRect(-GRID_SIZE / 2, -GRID_SIZE / 2, GRID_SIZE, GRID_SIZE);
    trackMap.needsUpdate = true;
    isEmpty = true;
}
