import * as THREE from 'three';
import { sampleGround } from './ground-shape.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils;

/** The detailed square around the board. */
const PATCH_SIZE = 16;
const PATCH_CELLS = 160; // Per side. Fewer than 128 makes the slopes between terrains jagged.
const OCCLUSION_REACH = 2; // Cells
const OCCLUSION_STRENGTH = 3;

/** The plain around it, in rings that grow with the distance. */
const PLAIN_RADIUS = { inner: 7.95, outer: 150 }; // Starts beyond the board's corners, under the patch.
const PLAIN_RINGS = 70;
const PLAIN_SEGMENTS = 160;
/** Rings under the patch sit slightly lower, so that the two never flicker. */
const HIDDEN_RINGS = 8;

/** The part of the elevation map around the board, as a share of its width and height: the crater floor. */
const MAP_CENTER = { u: 0.55, v: 0.5 };
const MAP_SPAN = 300; // World units
const MAP_HEIGHT = 34; // World units between the lowest and highest point. Exaggerated about 3 times.
/** The hills rise between these distances. Closer ones would hide the board from a distant, low camera. */
const HILLS = { start: 30, end: 80 };

function createGeometry(positions, ground, indices) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('ground', new THREE.BufferAttribute(ground, 4));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
}

/** The board and its surroundings, for one level. Dispose it when the level closes. */
export function createBoardGeometry(grid) {
    const side = PATCH_CELLS + 1;
    const positions = new Float32Array(side * side * 3);
    const ground = new Float32Array(side * side * 4);
    const indices = [];

    for (let row = 0, i = 0; row < side; row++) {
        for (let column = 0; column < side; column++, i++) {
            const x = (column / PATCH_CELLS - 0.5) * PATCH_SIZE;
            const z = (row / PATCH_CELLS - 0.5) * PATCH_SIZE;
            const { height, weights } = sampleGround(grid, x, z);
            positions.set([x, height, z], i * 3);
            ground.set(weights, i * 4);
            if (row < PATCH_CELLS && column < PATCH_CELLS) {
                indices.push(i, i + side, i + 1, i + 1, i + side, i + side + 1);
            }
        }
    }

    // Ambient occlusion: points lower than their surroundings receive less light from the sky.
    const heightAt = (row, column) => {
        const index = clamp(row, 0, PATCH_CELLS) * side + clamp(column, 0, PATCH_CELLS);
        return positions[index * 3 + 1];
    };
    for (let row = 0, i = 0; row < side; row++) {
        for (let column = 0; column < side; column++, i++) {
            const around = (heightAt(row - OCCLUSION_REACH, column) + heightAt(row + OCCLUSION_REACH, column)
                + heightAt(row, column - OCCLUSION_REACH) + heightAt(row, column + OCCLUSION_REACH)) / 4;
            ground[i * 4 + 3] = clamp(1 - (around - heightAt(row, column)) * OCCLUSION_STRENGTH, 0.55, 1.08);
        }
    }
    return createGeometry(positions, ground, indices);
}

/**
 * Everything beyond the board. The same for every level.
 *
 * @param {number[][]} grid Any grid: only the plain outside the board is used.
 * @param {(x: number, z: number) => number} getHillHeight See loadHills().
 */
export function createPlainGeometry(grid, getHillHeight) {
    const positions = new Float32Array((PLAIN_RINGS + 1) * PLAIN_SEGMENTS * 3);
    const ground = new Float32Array((PLAIN_RINGS + 1) * PLAIN_SEGMENTS * 4);
    const indices = [];

    for (let ring = 0, i = 0; ring <= PLAIN_RINGS; ring++) {
        const radius = PLAIN_RADIUS.inner * (PLAIN_RADIUS.outer / PLAIN_RADIUS.inner) ** (ring / PLAIN_RINGS);
        for (let segment = 0; segment < PLAIN_SEGMENTS; segment++, i++) {
            const angle = segment / PLAIN_SEGMENTS * Math.PI * 2;
            const x = Math.cos(angle) * radius;
            const z = Math.sin(angle) * radius;
            const height = sampleGround(grid, x, z).height + getHillHeight(x, z) - (ring < HIDDEN_RINGS ? 0.03 : 0);
            positions.set([x, height, z], i * 3);
            ground.set([1, 0, 0, 1], i * 4);
            if (ring < PLAIN_RINGS) {
                const next = segment + 1 < PLAIN_SEGMENTS ? i + 1 : i + 1 - PLAIN_SEGMENTS; // Closes the ring
                indices.push(i, next, i + PLAIN_SEGMENTS, next, next + PLAIN_SEGMENTS, i + PLAIN_SEGMENTS);
            }
        }
    }
    return createGeometry(positions, ground, indices);
}

/** Loads an elevation image. The result gives the height of the hills at a world position. */
export async function loadHills(url) {
    const image = await new THREE.ImageLoader().loadAsync(url);
    const canvas = document.createElement('canvas');
    const { width, height } = Object.assign(canvas, { width: image.width, height: image.height });
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, width, height);
    const getPixel = (column, row) => data[(row * width + column) * 4] / 255;

    /** From 0 to 1, at a position in the image, also from 0 to 1. */
    const getElevation = (u, v) => {
        const x = clamp(u, 0, 1) * (width - 1.01);
        const y = clamp(v, 0, 1) * (height - 1.01);
        const [column, row] = [Math.floor(x), Math.floor(y)];
        return lerp(
            lerp(getPixel(column, row), getPixel(column + 1, row), x - column),
            lerp(getPixel(column, row + 1), getPixel(column + 1, row + 1), x - column),
            y - row
        );
    };
    const floor = getElevation(MAP_CENTER.u, MAP_CENTER.v);
    return (x, z) => smoothstep(Math.hypot(x, z), HILLS.start, HILLS.end) * MAP_HEIGHT
        * (getElevation(MAP_CENTER.u + x / MAP_SPAN, MAP_CENTER.v + z / MAP_SPAN) - floor);
}
