import * as THREE from 'three';
import { TERRAIN, TERRAIN_COLORS } from '../config.js';
import { camera } from './camera.js';
import { getWorldPosition, TILE_SURFACE } from './coordinates.js';
import { spawnDust, updateDust } from './dust.js';
import { isWebGLAvailable, onFrame, removeAndDispose, scene } from './engine.js';
import { clearMarkers, updateMarkers } from './path-markers.js';
import { animateHover, createRover } from './rover-model.js';

// Per 60th of a second (see onFrame)
const DRIVE_SPEED = 0.08; // Tiles
const MAX_DRIVE_STEPS = 360; // Long routes speed up to finish within 6 seconds
const DUST_CHANCE = 0.4; // While on sand
const ROVER_START_ANGLE = Math.PI / 4;

function createTerrainMaterial(terrain, roughness) {
    return new THREE.MeshStandardMaterial({ color: TERRAIN_COLORS[terrain], roughness, flatShading: true });
}

const TERRAIN_MATERIALS = {
    [TERRAIN.CRUST]: createTerrainMaterial(TERRAIN.CRUST, 0.9),
    [TERRAIN.CRATER]: createTerrainMaterial(TERRAIN.CRATER, 1),
    [TERRAIN.SAND]: createTerrainMaterial(TERRAIN.SAND, 0.7),
    [TERRAIN.BOULDER]: createTerrainMaterial(TERRAIN.BOULDER, 1)
};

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

let tiles = [];
let pickups = [];
let rover = null;
let flag = null;

/** The rover's current drive, or null when parked. */
let drive = null;

function addTileMesh(geometry, terrain, position, tile) {
    const mesh = new THREE.Mesh(geometry, TERRAIN_MATERIALS[terrain]);
    mesh.position.copy(position);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = tile;
    scene.add(mesh);
    tiles.push(mesh);
    return mesh;
}

function addTile(tile) {
    if (tile.cost !== TERRAIN.BOULDER) {
        addTileMesh(TILE_GEOMETRY, tile.cost, getWorldPosition(tile, tile.cost), tile);
        return;
    }

    // Boulders rest on a crust pedestal.
    addTileMesh(TILE_GEOMETRY, TERRAIN.CRUST, getWorldPosition(tile, TERRAIN.CRUST), tile);
    const boulder = addTileMesh(BOULDER_GEOMETRY, TERRAIN.BOULDER, getWorldPosition(tile, TERRAIN.BOULDER), tile);
    boulder.rotation.set(Math.random(), Math.random(), Math.random());
    boulder.scale.set(1, 1.5, 1);
}

function addPickup({ geometry, material, lift }, position, grid) {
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
    const { grid, start, end, waypoint, batteries = [] } = level;

    grid.forEach((row, r) => row.forEach((cost, c) => addTile({ r, c, cost })));
    if (waypoint) addPickup(WAYPOINT, waypoint, grid);
    batteries.forEach((battery) => addPickup(BATTERY, battery, grid));

    rover = createRover(skinId);
    scene.add(rover);
    parkRover(level);

    flag = createFlag();
    flag.position.copy(getWorldPosition(end, grid[end.r][end.c]));
    scene.add(flag);
}

export function clearLevel() {
    drive = null;
    clearMarkers();
    scene.remove(...tiles, ...pickups);
    tiles = [];
    pickups = [];
    if (rover) removeAndDispose(rover);
    if (flag) removeAndDispose(flag);
    rover = null;
    flag = null;
}

/** Stops the rover and returns it to the starting tile. */
export function parkRover({ grid, start }) {
    drive = null;
    rover.position.copy(getWorldPosition(start, grid[start.r][start.c], TILE_SURFACE));
    rover.rotation.set(0, ROVER_START_ANGLE, 0);
}

/** Drives the rover along a path. Without WebGL, completes immediately. */
export function driveRover(path, onComplete) {
    if (!isWebGLAvailable()) {
        onComplete();
        return;
    }
    const speed = Math.max(DRIVE_SPEED, path.length / MAX_DRIVE_STEPS);
    drive = { path, speed, index: 0, progress: 0, onComplete };
}

function updateDrive(step) {
    drive.progress += drive.speed * step;
    while (drive.progress >= 1 && drive.index < drive.path.length - 1) {
        drive.progress--;
        drive.index++;
    }

    const from = drive.path[drive.index];
    const to = drive.path[drive.index + 1];

    if (!to) {
        rover.position.copy(getWorldPosition(from, from.cost, TILE_SURFACE));
        const { onComplete } = drive;
        drive = null;
        onComplete();
        return;
    }

    const target = getWorldPosition(to, to.cost, TILE_SURFACE);
    rover.position.copy(getWorldPosition(from, from.cost, TILE_SURFACE)).lerp(target, drive.progress);
    rover.lookAt(target.x, rover.position.y, target.z);

    if (from.cost === TERRAIN.SAND && Math.random() < DUST_CHANCE * step) spawnDust(rover.position);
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
    else if (rover) animateHover(rover);

    updateDust(step);
    updateMarkers(step);
    pickups.forEach((pickup) => { pickup.rotation.y += 0.02 * step; });
    if (flag) flag.userData.fabric.rotation.y = Math.sin(Date.now() * 0.003) * 0.3;
});
