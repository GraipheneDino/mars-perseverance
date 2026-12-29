import * as THREE from 'three';
import { TERRAIN } from '../config.js';
import { camera } from './camera.js';
import { getWorldPosition } from './coordinates.js';
import { clearDust, updateDust } from './dust.js';
import { isWebGLAvailable, onFrame, removeAndDispose, scene } from './engine.js';
import { showBoard } from './ground.js';
import { clearMarkers, updateMarkers } from './path-markers.js';
import { animateHover, getRover } from './rover-model.js';
import { placeAtStart, startDrive } from './rover-motion.js';
import { clearTracks } from './tracks.js';

// Invisible shapes that getTileAt() tests. The ground itself has too many triangles for that.
// The top face sits at TILE_SURFACE. The base extends down into the ground.
const TILE_GEOMETRY = new THREE.BoxGeometry(0.95, 2.5, 0.95).translate(0, -0.75, 0);
const BOULDER_GEOMETRY = new THREE.DodecahedronGeometry(0.48);

// Pickups glow in the colors of the terrain guide. A light base color or tone mapping would wash them out.
const WAYPOINT = {
    geometry: new THREE.OctahedronGeometry(0.3),
    material: new THREE.MeshStandardMaterial({
        color: 0x004466, emissive: 0x00a0ff, transparent: true, opacity: 0.8, toneMapped: false
    }),
    lift: 0.6
};
const BATTERY = {
    geometry: new THREE.BoxGeometry(0.4, 0.1, 0.4),
    material: new THREE.MeshStandardMaterial({ color: 0x115511, emissive: 0x22dd22, toneMapped: false }),
    lift: 0.55
};

const raycaster = new THREE.Raycaster();

let grid = null;
let tiles = [];
let pickups = [];
let rover = null;
let flag = null;

/** The rover's current drive, or null when parked: { move, onComplete }. */
let drive = null;

function addTileMesh(geometry, position, tile) {
    const mesh = new THREE.Mesh(geometry);
    mesh.position.copy(position);
    mesh.visible = false; // The raycaster still finds it.
    mesh.userData = tile;
    scene.add(mesh);
    tiles.push(mesh);
    return mesh;
}

function addTile(tile) {
    if (tile.cost !== TERRAIN.BOULDER) {
        addTileMesh(TILE_GEOMETRY, getWorldPosition(tile, tile.cost), tile);
        return;
    }

    // Boulders rest on a crust pedestal.
    addTileMesh(TILE_GEOMETRY, getWorldPosition(tile, TERRAIN.CRUST), tile);
    const boulder = addTileMesh(BOULDER_GEOMETRY, getWorldPosition(tile, TERRAIN.BOULDER), tile);
    boulder.rotation.set(Math.random(), Math.random(), Math.random());
    boulder.scale.set(1, 1.5, 1);
}

function addPickup({ geometry, material, lift }, position) {
    const pickup = new THREE.Mesh(geometry, material);
    pickup.position.copy(getWorldPosition(position, grid[position.r][position.c], lift));
    scene.add(pickup);
    pickups.push(pickup);
}

function createFlag() {
    const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 1.5, 8),
        new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.8 })
    );
    pole.position.y = 0.75;
    pole.castShadow = true;

    const fabric = new THREE.Mesh(
        new THREE.PlaneGeometry(0.5, 0.35).translate(0.25, 0, 0),
        // The glow stands for sunlight shining through the fabric: the default view shows its shaded side.
        new THREE.MeshStandardMaterial({ color: 0xff3333, emissive: 0x991111, side: THREE.DoubleSide })
    );
    fabric.position.y = 1.3;
    fabric.castShadow = true;

    const group = new THREE.Group();
    group.add(pole, fabric);
    group.userData.fabric = fabric;
    return group;
}

/**
 * Replaces the current level, if any.
 *
 * @param {import('../core/route-planner.js').Level} level
 * @param {number} skinId
 */
export function showLevel(level, skinId) {
    clearLevel();
    const { end, waypoint, batteries = [] } = level;
    ({ grid } = level);

    grid.forEach((row, r) => row.forEach((cost, c) => addTile({ r, c, cost })));
    showBoard(grid);
    if (waypoint) addPickup(WAYPOINT, waypoint);
    batteries.forEach((battery) => addPickup(BATTERY, battery));

    rover = getRover(skinId);
    scene.add(rover);
    parkRover(level);

    flag = createFlag();
    flag.position.copy(getWorldPosition(end, grid[end.r][end.c]));
    scene.add(flag);
}

export function clearLevel() {
    drive = null;
    clearMarkers();
    clearTracks();
    clearDust();
    showBoard(null);
    scene.remove(...tiles, ...pickups);
    tiles = [];
    pickups = [];
    if (rover) scene.remove(rover);
    if (flag) removeAndDispose(flag);
    rover = null;
    flag = null;
}

/** Stops the rover and returns it to the starting tile. */
export function parkRover(level) {
    drive = null;
    placeAtStart(rover, level);
}

/** Drives the rover along a path. Without WebGL, completes immediately. */
export function driveRover(path, onComplete) {
    if (!isWebGLAvailable()) {
        onComplete();
        return;
    }
    drive = { move: startDrive(rover, grid, path), onComplete };
}

function updateDrive(step) {
    if (!drive.move(step)) return;

    const { onComplete } = drive;
    drive = null;
    onComplete();
}

/**
 * Finds the tile under a screen position.
 *
 * @returns {{ r: number, c: number, cost: number } | null}
 */
export function getTileAt(clientX, clientY) {
    const pointer = new THREE.Vector2(
        (clientX / window.innerWidth) * 2 - 1,
        -(clientY / window.innerHeight) * 2 + 1
    );
    raycaster.setFromCamera(pointer, camera);
    return raycaster.intersectObjects(tiles)[0]?.object.userData ?? null;
}

onFrame((step) => {
    if (drive) updateDrive(step);
    if (rover) animateHover(rover);

    updateDust(step);
    updateMarkers(step);
    pickups.forEach((pickup) => { pickup.rotation.y += 0.02 * step; });
    if (flag) flag.userData.fabric.rotation.y = Math.sin(Date.now() * 0.003) * 0.3;
});
