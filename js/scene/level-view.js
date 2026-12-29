import * as THREE from 'three';
import { TERRAIN } from '../config.js';
import { camera } from './camera.js';
import { getWorldPosition } from './coordinates.js';
import { CRUISE_SPEED } from './drive-plan.js';
import { clearDust, updateDust } from './dust.js';
import { isWebGLAvailable, onFrame, scene } from './engine.js';
import { showBoard } from './ground.js';
import { clearMarkers, updateMarkers } from './path-markers.js';
import { createPickups, restorePickups, updatePickups } from './pickups.js';
import { animateHover, getRover } from './rover-model.js';
import { placeAtStart, startDrive } from './rover-motion.js';
import { setMotorSpeed } from './sound.js';
import { clearTracks } from './tracks.js';

// Invisible shapes that getTileAt() tests. The ground itself has too many triangles for that.
// The top face sits at TILE_SURFACE. The base extends down into the ground.
const TILE_GEOMETRY = new THREE.BoxGeometry(0.95, 2.5, 0.95).translate(0, -0.75, 0);
const BOULDER_GEOMETRY = new THREE.DodecahedronGeometry(0.48);

const raycaster = new THREE.Raycaster();

let grid = null;
let tiles = [];
let pickups = null;
let rover = null;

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

/**
 * Replaces the current level, if any.
 *
 * @param {import('../core/route-planner.js').Level} level
 * @param {number} skinId
 */
export function showLevel(level, skinId) {
    clearLevel();
    ({ grid } = level);

    grid.forEach((row, r) => row.forEach((cost, c) => addTile({ r, c, cost })));
    showBoard(grid);
    pickups = createPickups(level);
    scene.add(pickups);

    rover = getRover(skinId);
    scene.add(rover);
    parkRover(level);
}

export function clearLevel() {
    drive = null;
    clearMarkers();
    clearTracks();
    clearDust();
    showBoard(null);
    scene.remove(...tiles);
    if (rover) scene.remove(rover, pickups);
    tiles = [];
    rover = null;
    pickups = null;
}

/** Stops the rover, returns it to the starting tile and restores what it collected. */
export function parkRover(level) {
    drive = null;
    placeAtStart(rover, level);
    restorePickups();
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
    const { x, z } = rover.position;
    const hasArrived = drive.move(step);
    const moved = Math.hypot(rover.position.x - x, rover.position.z - z);
    if (step > 0) setMotorSpeed(moved / step / CRUISE_SPEED);
    if (!hasArrived) return;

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
    else setMotorSpeed(0);
    if (rover) {
        animateHover(rover);
        updatePickups(step, drive && rover.position);
    }

    updateDust(step);
    updateMarkers();
});
