import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { getWorldPosition, TILE_SURFACE } from './coordinates.js';
import { prefersReducedMotion } from './engine.js';
import { sampleGround } from './ground-shape.js';
import { createParts, MATERIALS } from './rover-parts.js';
import { playPickupSound } from './sound.js';

const TURN_SPEED = 0.012; // Radians per 60th of a second
const BLINK_SPEED = 0.04;
const COLLECT_DISTANCE = 0.35; // Tiles
const COLLECT_DURATION = 24; // In 60ths of a second
/** The relay stands in a corner of its tile, so that the rover can park next to it. */
const RELAY_OFFSET = { x: 0.4, z: -0.4 };

const RELAY_LIGHT = { on: new THREE.Color(0xff2a1a), off: new THREE.Color(0x4a0a08) };

/** These glow in the colors of the terrain guide. Tone mapping would wash them out. */
const createGlow = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
const glow = { blue: createGlow(0x1fa2ff), green: createGlow(0x33ff33), red: createGlow(RELAY_LIGHT.on) };
const { white, dark, warning, aluminum, steel } = MATERIALS;

const cylinder = (radius, height, topRadius = radius) => new THREE.CylinderGeometry(topRadius, radius, height, 24);
const ALONG_X = [0, 0, Math.PI / 2];

/** A soft ring of light that lies on the ground. */
function createRing(color) {
    const size = 64;
    const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
    const context = canvas.getContext('2d');
    const gradient = context.createRadialGradient(size / 2, size / 2, size * 0.24, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, 'rgb(255 255 255 / 0.1)');
    gradient.addColorStop(0.55, 'rgb(255 255 255 / 0.9)');
    gradient.addColorStop(1, 'rgb(255 255 255 / 0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);

    const ring = new THREE.Mesh(
        new THREE.PlaneGeometry(0.95, 0.95).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
            color, map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false, toneMapped: false
        })
    );
    ring.position.y = 0.06;
    return ring;
}

/** A sealed sample tube, like those that Perseverance leaves on the ground. */
function createSampleTube() {
    return createParts()
        .add(dark, cylinder(0.17, 0.05), [0, 0.03, 0])
        .add(aluminum, cylinder(0.105, 0.56), [0, 0.33, 0])
        .add(glow.blue, cylinder(0.125, 0.26), [0, 0.34, 0])
        .add(steel, cylinder(0.13, 0.05), [0, 0.18, 0])
        .add(steel, cylinder(0.13, 0.05), [0, 0.5, 0])
        .add(aluminum, cylinder(0.12, 0.09, 0.07), [0, 0.65, 0])
        .add(glow.blue, new THREE.SphereGeometry(0.05, 16, 8), [0, 0.7, 0])
        .addTo(new THREE.Group())
        .add(createRing(0x1fa2ff));
}

function createBattery() {
    const parts = createParts()
        .add(dark, new RoundedBoxGeometry(0.42, 0.24, 0.27, 2, 0.03), [0, 0.15, 0])
        .add(aluminum, new RoundedBoxGeometry(0.07, 0.27, 0.3, 2, 0.02), [-0.22, 0.15, 0])
        .add(aluminum, new RoundedBoxGeometry(0.07, 0.27, 0.3, 2, 0.02), [0.22, 0.15, 0])
        .add(steel, cylinder(0.05, 0.05), [0.275, 0.15, 0], ALONG_X);
    for (const x of [-0.12, -0.04, 0.04, 0.12]) {
        parts.add(glow.green, new RoundedBoxGeometry(0.055, 0.25, 0.28, 2, 0.01), [x, 0.155, 0]);
    }
    return parts.addTo(new THREE.Group()).add(createRing(0x33ff33));
}

/** The goal: a mast with a turning dish and a warning light. */
function createRelay() {
    const mast = createParts()
        .add(dark, cylinder(0.12, 0.05), [0, 0.02, 0])
        .add(white, cylinder(0.04, 1.25, 0.03), [0, 0.64, 0])
        .add(glow.red, new THREE.SphereGeometry(0.075, 16, 10), [0, 1.5, 0])
        .add(steel, cylinder(0.015, 0.26), [0, 1.36, 0]);
    for (const y of [0.45, 0.8]) mast.add(warning, cylinder(0.046, 0.14), [0, y, 0]);
    for (let i = 0; i < 3; i++) {
        const angle = i / 3 * Math.PI * 2;
        const strut = cylinder(0.01, 0.36).rotateZ(0.6).translate(0.1, 0.17, 0).rotateY(angle);
        mast.add(steel, strut);
    }
    const dish = new THREE.SphereGeometry(0.42, 24, 8, 0, Math.PI * 2, 0, Math.PI / 3.6)
        .rotateX(Math.PI).translate(0, 0.42, 0).rotateX(Math.PI / 3);
    const head = createParts()
        .add(white, dish, [0, 1.08, 0.04])
        .add(steel, cylinder(0.012, 0.34).translate(0, 0.17, 0).rotateX(Math.PI / 3), [0, 1.08, 0.04])
        .add(dark, new RoundedBoxGeometry(0.1, 0.12, 0.1, 2, 0.02), [0, 1.08, 0])
        .addTo(new THREE.Group());
    head.name = 'head';
    return mast.addTo(new THREE.Group()).add(head);
}

/** Created once. Copies share their geometry and materials, so nothing needs to be disposed. */
const models = { tube: createSampleTube(), battery: createBattery(), relay: createRelay(), goalRing: createRing(0xff4a30) };

const group = new THREE.Group();
/** @type {{ object: THREE.Object3D, height: number, collectedFor: number | null }[]} */
let pickups = [];
let relayHead = null;
let blinkPhase = 0;

function addPickup(model, tile, grid) {
    const object = model.clone();
    object.position.copy(getWorldPosition(tile, grid[tile.r][tile.c], TILE_SURFACE));
    group.add(object);
    pickups.push({ object, height: object.position.y, collectedFor: null });
}

/**
 * Creates the Science Core, the batteries and the Comm Relay of a level.
 *
 * @param {import('../core/route-planner.js').Level} level
 * @returns {THREE.Group} Add it to the scene. The same group is used for every level.
 */
export function createPickups({ grid, end, waypoint, batteries = [] }) {
    group.clear();
    pickups = [];
    if (waypoint) addPickup(models.tube, waypoint, grid);
    batteries.forEach((battery) => addPickup(models.battery, battery, grid));

    const goal = getWorldPosition(end, grid[end.r][end.c], TILE_SURFACE);
    const ring = models.goalRing.clone();
    ring.position.add(goal);
    const relay = models.relay.clone();
    relay.position.set(goal.x + RELAY_OFFSET.x, 0, goal.z + RELAY_OFFSET.z);
    relay.position.y = sampleGround(grid, relay.position.x, relay.position.z).height;
    relayHead = relay.getObjectByName('head');
    return group.add(ring, relay);
}

/** Brings back everything that the rover has collected. */
export function restorePickups() {
    for (const pickup of pickups) {
        pickup.collectedFor = null;
        pickup.object.visible = true;
        pickup.object.position.y = pickup.height;
        pickup.object.scale.setScalar(1);
    }
}

function collect(pickup, step) {
    pickup.collectedFor += step;
    const progress = Math.min(pickup.collectedFor / COLLECT_DURATION, 1);
    pickup.object.scale.setScalar(1 - progress);
    pickup.object.position.y = pickup.height + progress * 0.5;
    pickup.object.visible = progress < 1;
}

/** @param {THREE.Vector3 | null} roverPosition While driving, so that the rover collects what it passes. */
export function updatePickups(step, roverPosition) {
    for (const pickup of pickups) {
        const { position } = pickup.object;
        if (pickup.collectedFor !== null) {
            if (pickup.object.visible) collect(pickup, step);
        } else if (roverPosition && Math.hypot(position.x - roverPosition.x, position.z - roverPosition.z) < COLLECT_DISTANCE) {
            pickup.collectedFor = 0;
            playPickupSound();
        }
    }
    if (prefersReducedMotion()) return;

    pickups.forEach(({ object }) => { object.rotation.y += TURN_SPEED * step; });
    if (relayHead) relayHead.rotation.y += TURN_SPEED / 2 * step;
    blinkPhase += BLINK_SPEED * step;
    glow.red.color.lerpColors(RELAY_LIGHT.off, RELAY_LIGHT.on, THREE.MathUtils.smoothstep(Math.sin(blinkPhase), -0.4, 0.4));
}
