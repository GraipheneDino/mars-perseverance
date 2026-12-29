import * as THREE from 'three';
import { GRID_SIZE, TERRAIN } from '../config.js';
import { createGroundMaterial } from './ground-material.js';
import { createBoardGeometry, createPlainGeometry, loadHills } from './ground-mesh.js';
import { createRocks, placeBoulders } from './rocks.js';
import { trackMap } from './tracks.js';

const ASSETS = 'assets/ground/';
const BORDER_STRENGTH = 0.55;
const EMPTY_GRID = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(TERRAIN.CRUST));

/** Neutral pixels that stand in for a texture until it has loaded, or if it cannot load. */
const PLACEHOLDERS = { color: 'rgb(128 128 128)', normal: 'rgb(128 128 255)', arm: 'rgb(255 235 0)' };

const landscape = new THREE.Group();
const borderStrength = { value: 0 };
let board = null;
let emptyBoardGeometry = null;

/** Shows the placeholder at once, then replaces it with the file. */
function createTexture(terrain, map) {
    const pixel = document.createElement('canvas');
    pixel.width = pixel.height = 1;
    const context = pixel.getContext('2d');
    context.fillStyle = PLACEHOLDERS[map];
    context.fillRect(0, 0, 1, 1);

    const texture = new THREE.Texture(pixel);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
    if (map === 'color') texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;

    const url = `${ASSETS}${terrain}-${map}.webp`;
    new THREE.ImageLoader().loadAsync(url).then((image) => {
        texture.dispose(); // The GPU cannot resize an existing texture.
        texture.image = image;
        texture.needsUpdate = true;
    }).catch(() => console.warn(`${url} is unavailable. The ground stays plain.`));
    return texture;
}

/** Creates the ground, the rocks and the hills. Their files load in the background. */
export function createLandscape() {
    const material = createGroundMaterial(['crust', 'crater', 'sand'].map((terrain) => ({
        color: createTexture(terrain, 'color'),
        normal: createTexture(terrain, 'normal'),
        arm: createTexture(terrain, 'arm')
    })), borderStrength, trackMap);

    emptyBoardGeometry = createBoardGeometry(EMPTY_GRID);
    board = new THREE.Mesh(emptyBoardGeometry, material);
    board.castShadow = true;
    board.receiveShadow = true;

    const plain = new THREE.Mesh(createPlainGeometry(EMPTY_GRID, () => 0), material);
    plain.receiveShadow = true;
    loadHills(`${ASSETS}jezero.png`).then((getHillHeight) => {
        plain.geometry.dispose();
        plain.geometry = createPlainGeometry(EMPTY_GRID, getHillHeight);
    }).catch(() => console.warn('The elevation data is unavailable. The horizon stays flat.'));

    return landscape.add(board, plain, createRocks());
}

/** Shapes the ground for a level. Without a grid, it becomes an empty plain. */
export function showBoard(grid) {
    if (!board) return; // WebGL is unavailable.

    if (board.geometry !== emptyBoardGeometry) board.geometry.dispose();
    board.geometry = grid ? createBoardGeometry(grid) : emptyBoardGeometry;
    borderStrength.value = grid ? BORDER_STRENGTH : 0;
    placeBoulders(grid ?? EMPTY_GRID);
}

/** Moves the ground, the rocks and the hills up or down. The default is 0. */
export function setLandscapeHeight(y) {
    landscape.position.y = y;
}
