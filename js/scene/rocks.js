import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GRID_SIZE, TERRAIN } from '../config.js';
import { getWorldPosition } from './coordinates.js';
import { sampleGround } from './ground-shape.js';
import { QUALITY_LEVELS } from './quality.js';

const ROCK_URL = 'assets/models/rock.glb';
const BOULDER_WIDTH = 0.92; // Tiles
const SINK_DEPTH = 0.05; // Share of a rock's width that is below the ground

/** The board is a square, so a circle around it would not keep its corners clear. */
const CLEAR_DISTANCE = 6;
/** Beyond 30 units the hills begin, which sampleGround() doesn't know. */
const SCATTER_RADIUS = { inner: 6.2, outer: 29 };

/** Simple shapes until the rock file has loaded, so that a boulder is never invisible. */
const placeholder = normalizeGeometry(new THREE.DodecahedronGeometry(1));
const boulders = createRockMesh(GRID_SIZE ** 2, 0x745a4e);
const scatteredRocks = createRockMesh(Math.max(...Object.values(QUALITY_LEVELS).map((level) => level.scatteredRocks)), 0x9a6248);

/** Makes a shape 1 unit wide and puts the middle of its underside at the origin. */
function normalizeGeometry(geometry) {
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    return geometry
        .translate(-(min.x + max.x) / 2, -min.y, -(min.z + max.z) / 2)
        .scale(...Array(3).fill(1 / (max.x - min.x)));
}

function createRockMesh(capacity, color) {
    const mesh = new THREE.InstancedMesh(placeholder, new THREE.MeshStandardMaterial({ color }), capacity);
    mesh.count = 0;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false; // Its bounds would be outdated after every change.
    return mesh;
}

function placeRock(mesh, index, grid, { x, z, width, stretch }) {
    const position = new THREE.Vector3(x, sampleGround(grid, x, z).height - SINK_DEPTH * width, z);
    const rotation = new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, Math.random() * Math.PI * 2);
    const scale = new THREE.Vector3(width, width * stretch, width);
    mesh.setMatrixAt(index, new THREE.Matrix4().compose(position, rotation, scale));
    mesh.instanceMatrix.needsUpdate = true;
}

/** Puts a boulder on every boulder tile. */
export function placeBoulders(grid) {
    const tiles = grid.flatMap((row, r) => row.flatMap((terrain, c) => (terrain === TERRAIN.BOULDER ? [{ r, c }] : [])));
    tiles.forEach((tile, i) => {
        const { x, z } = getWorldPosition(tile, TERRAIN.BOULDER);
        placeRock(boulders, i, grid, { x, z, width: BOULDER_WIDTH, stretch: THREE.MathUtils.randFloat(1.3, 1.65) });
    });
    boulders.count = tiles.length;
}

/** Many small rocks near the board, and a few large ones farther away. */
function scatterRocks() {
    const emptyGrid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(TERRAIN.CRUST));
    const { inner, outer } = SCATTER_RADIUS;
    for (let i = 0; i < scatteredRocks.instanceMatrix.count;) {
        const angle = Math.random() * Math.PI * 2;
        const radius = inner + Math.random() ** 2 * (outer - inner);
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;
        if (Math.max(Math.abs(x), Math.abs(z)) < CLEAR_DISTANCE) continue;

        const width = 0.1 + Math.random() ** 4 * (radius > 10 ? 2.2 : 0.5);
        placeRock(scatteredRocks, i++, emptyGrid, { x, z, width, stretch: THREE.MathUtils.randFloat(0.8, 1.3) });
    }
}

/** The file stores compressed coordinates and a scale to undo that. Instances need the real size. */
function getRealGeometry(mesh) {
    const geometry = mesh.geometry.clone();
    for (const [name, attribute] of Object.entries(geometry.attributes)) {
        const values = Array.from({ length: attribute.count }, (_, i) => (
            Array.from({ length: attribute.itemSize }, (_, component) => attribute.getComponent(i, component))
        ));
        geometry.setAttribute(name, new THREE.Float32BufferAttribute(values.flat(), attribute.itemSize));
    }
    return geometry.applyMatrix4(mesh.matrixWorld);
}

async function loadRock() {
    const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(ROCK_URL);
    scene.updateMatrixWorld(true);
    const rock = scene.getObjectByProperty('isMesh', true);
    const geometry = normalizeGeometry(getRealGeometry(rock));
    for (const mesh of [boulders, scatteredRocks]) {
        const { color } = mesh.material;
        mesh.geometry = geometry;
        mesh.material = rock.material.clone();
        mesh.material.color = color;
    }
}

export function createRocks() {
    scatterRocks();
    loadRock().catch(() => console.warn(`${ROCK_URL} is unavailable. Rocks keep a simple shape.`));
    return new THREE.Group().add(boulders, scatteredRocks);
}

/** @param {number} count At most the highest number in QUALITY_LEVELS. */
export function setScatteredRockCount(count) {
    scatteredRocks.count = count;
}
