import * as THREE from 'three';
import { GRID_SIZE, TERRAIN } from '../config.js';
import { createGroundMaterial } from './ground-material.js';
import { createBoardGeometry, createPlainGeometry, loadHills } from './ground-mesh.js';
import { loadInOrder } from './model-loader.js';
import { routeMap } from './path-markers.js';
import { createRocks, placeBoulders } from './rocks.js';
import { trackMap } from './tracks.js';

const ASSETS = 'assets/ground/';
const BORDER_STRENGTH = 0.55;
const TERRAIN_NAMES = ['crust', 'crater', 'sand'];
const FADE_DURATION = 30; // In 60ths of a second
const EMPTY_GRID = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(TERRAIN.CRUST));

/** Neutral pixels that stand in for a texture until it has loaded, or if it cannot load. */
const PLACEHOLDERS = { color: 'rgb(128 128 128)', normal: 'rgb(128 128 255)', arm: 'rgb(255 235 0)' };

const landscape = new THREE.Group();
const borderStrength = { value: 0 };
const textureStrength = { value: 0 };
let board = null;
let emptyBoardGeometry = null;
let areTexturesReady = false;

function createPlaceholder(map) {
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
    return texture;
}

/** Replaces the placeholders all at once. Files that cannot load leave theirs in place. */
async function loadTextures(sets) {
    const loader = new THREE.ImageLoader();
    const downloads = TERRAIN_NAMES.flatMap((terrain, i) => Object.entries(sets[i]).map(async ([map, texture]) => {
        const url = `${ASSETS}${terrain}-${map}.webp`;
        try {
            const image = await loader.loadAsync(url);
            await image.decode(); // Otherwise the next frame would wait for it.
            return { texture, image };
        } catch {
            console.warn(`${url} is unavailable. The ground stays plain.`);
            return null;
        }
    }));
    for (const { texture, image } of (await Promise.all(downloads)).filter(Boolean)) {
        texture.dispose(); // The GPU cannot resize an existing texture.
        texture.image = image;
        texture.needsUpdate = true;
    }
    areTexturesReady = true;
}

/** Creates the ground, the rocks and the hills. Their files load in the background. */
export function createLandscape() {
    const sets = TERRAIN_NAMES.map(() => ({
        color: createPlaceholder('color'),
        normal: createPlaceholder('normal'),
        arm: createPlaceholder('arm')
    }));
    const material = createGroundMaterial(sets, {
        borderStrength, textureStrength, trackMap: { value: trackMap }, routeMap: { value: routeMap }
    });
    loadInOrder(() => loadTextures(sets));

    emptyBoardGeometry = createBoardGeometry(EMPTY_GRID);
    board = new THREE.Mesh(emptyBoardGeometry, material);
    board.castShadow = true;
    board.receiveShadow = true;

    const plain = new THREE.Mesh(createPlainGeometry(EMPTY_GRID, () => 0), material);
    plain.receiveShadow = true;
    loadInOrder(() => loadHills(`${ASSETS}jezero.png`)).then((getHillHeight) => {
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

/** Fades from plain colors to the textures once they have loaded. */
export function updateGround(step) {
    if (areTexturesReady) textureStrength.value = Math.min(textureStrength.value + step / FADE_DURATION, 1);
}

/** Moves the ground, the rocks and the hills up or down. The default is 0. */
export function setLandscapeHeight(y) {
    landscape.position.y = y;
}
