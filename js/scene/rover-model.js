import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { loadModel } from './model-loader.js';
import { addAxle, createParts, MATERIALS } from './rover-parts.js';

const { white, dark, armor, warning, fabric, fender, rust, rustStain, patch, solarCell, glass } = MATERIALS;
const { rubber, aluminum, gold, steel, blueGlow, headlight } = MATERIALS;

/** 3D model: NASA/JPL-Caltech. See tools/assets/rover.mjs. */
const PERSEVERANCE = { url: 'assets/models/perseverance.glb', scale: 0.26, wheelRadius: 0.2625 };

const box = (x, y, z, radius = 0.02) => new RoundedBoxGeometry(x, y, z, 2, Math.min(radius, x / 2, y / 2, z / 2));
const plate = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const rod = (radius, length, topRadius = radius) => new THREE.CylinderGeometry(topRadius, radius, length, 12);
/** Opens upward, with its lowest point at the origin. */
const dish = (radius) => new THREE.SphereGeometry(radius, 20, 8, 0, Math.PI * 2, 0, Math.PI / 3.2)
    .rotateX(Math.PI).translate(0, radius, 0);
const ALONG_X = [0, 0, Math.PI / 2];
const ALONG_Z = [Math.PI / 2, 0, 0];

/** Stands in for Perseverance until its file has loaded, or if it cannot load. */
function buildSimpleVanguard(rover) {
    createParts()
        .add(white, box(0.5, 0.25, 0.7), [0, 0.25, 0])
        .add(solarCell, plate(0.45, 0.02, 0.45), [0, 0.385, -0.05])
        .add(aluminum, rod(0.02, 0.4), [0, 0.5, 0.25])
        .add(white, box(0.15, 0.1, 0.1), [0, 0.7, 0.25])
        .addTo(rover);
    [0.25, 0, -0.25].forEach((z) => addAxle(rover, { x: 0.32, z, radius: 0.12, width: 0.1 }));
}

function buildVanguard(rover) {
    buildSimpleVanguard(rover);
    loadModel(PERSEVERANCE.url).then((model) => {
        model.scale.setScalar(PERSEVERANCE.scale);
        const wheels = [];
        model.traverse((object) => {
            object.castShadow = object.receiveShadow = true;
            if (object.name.startsWith('wheel_')) {
                wheels.push({ object, radius: PERSEVERANCE.wheelRadius * PERSEVERANCE.scale });
            }
        });
        rover.traverse((object) => object.geometry?.dispose());
        rover.clear().add(model);
        rover.userData.wheels = wheels;
    }).catch(() => console.warn(`${PERSEVERANCE.url} is unavailable. The rover keeps a simple shape.`));
}

/** An open frame like the Moon buggies of Apollo: two seats, fenders and a dish antenna. */
function buildApolloBuggy(rover) {
    const parts = createParts()
        .add(gold, box(0.4, 0.05, 0.8), [0, 0.21, 0])
        .add(gold, box(0.34, 0.11, 0.17), [0, 0.28, 0.29]) // Batteries
        .add(gold, box(0.36, 0.13, 0.14), [0, 0.29, -0.32]) // Tools
        .add(dark, box(0.07, 0.16, 0.05), [0, 0.32, 0.12]) // Controls
        .add(aluminum, rod(0.008, 0.1), [0, 0.43, 0.1], [0.4, 0, 0])
        .add(aluminum, rod(0.012, 0.42), [-0.13, 0.5, 0.33])
        .add(white, dish(0.17), [-0.13, 0.7, 0.33], [0.5, 0, 0.3])
        .add(aluminum, rod(0.005, 0.12).translate(0, 0.06, 0), [-0.13, 0.7, 0.33], [0.5, 0, 0.3])
        .add(aluminum, rod(0.005, 0.5), [0.17, 0.56, -0.34]) // Whip antenna
        .add(white, box(0.07, 0.06, 0.09), [0.13, 0.39, 0.33]) // Camera
        .add(dark, rod(0.02, 0.03), [0.13, 0.39, 0.385], ALONG_Z);
    for (const side of [-1, 1]) {
        parts
            .add(fabric, plate(0.15, 0.015, 0.17), [side * 0.1, 0.31, -0.08])
            .add(fabric, plate(0.15, 0.2, 0.015), [side * 0.1, 0.4, -0.18], [-0.2, 0, 0])
            .add(aluminum, rod(0.008, 0.24), [side * 0.18, 0.39, -0.18], [-0.2, 0, 0])
            .add(aluminum, rod(0.008, 0.24), [side * 0.02, 0.39, -0.18], [-0.2, 0, 0])
            .add(aluminum, rod(0.009, 0.8), [side * 0.2, 0.245, 0], ALONG_Z);
        for (const z of [-0.29, 0.29]) {
            const arch = new THREE.CylinderGeometry(0.175, 0.175, 0.14, 14, 1, true, -Math.PI / 3, Math.PI * 2 / 3);
            parts
                .add(fender, arch.rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), [side * 0.29, 0.15, z])
                .add(aluminum, rod(0.012, 0.2), [side * 0.2, 0.18, z], ALONG_X);
        }
    }
    parts.addTo(rover);
    [0.29, -0.29].forEach((z) => addAxle(rover, { x: 0.29, z, radius: 0.15, tire: MATERIALS.steel, hub: gold }));
}

/** A belt around the wheels of one side, with cleats. It is centered on the origin and runs along z. */
function createBelt(width, length, radius) {
    const half = length / 2 - radius;
    const outline = new THREE.Shape()
        .absarc(half, 0, radius, -Math.PI / 2, Math.PI / 2)
        .absarc(-half, 0, radius, Math.PI / 2, Math.PI * 1.5)
        .closePath();
    const belt = new THREE.ExtrudeGeometry(outline, { depth: width, bevelEnabled: false, curveSegments: 10 })
        .translate(0, 0, -width / 2).rotateY(-Math.PI / 2);

    // shortcut: the cleats don't move, only the wheels do. Improve it if the camera gets closer.
    const cleat = () => new THREE.BoxGeometry(width * 1.04, 0.025, 0.032);
    const cleats = [];
    for (let z = -half; z <= half + 0.001; z += half / 5) {
        cleats.push(cleat().translate(0, radius, z), cleat().translate(0, -radius, z));
    }
    for (const angle of [-60, -30, 0, 30, 60].map(THREE.MathUtils.degToRad)) {
        cleats.push(
            cleat().translate(0, radius, 0).rotateX(Math.PI / 2 + angle).translate(0, 0, half),
            cleat().translate(0, radius, 0).rotateX(-Math.PI / 2 + angle).translate(0, 0, -half)
        );
    }
    return [belt, ...cleats];
}

/** A heavy hull between two belts. */
function buildGoliathTank(rover) {
    const parts = createParts()
        .add(armor, box(0.42, 0.18, 0.72, 0.03), [0, 0.25, 0])
        .add(armor, box(0.4, 0.13, 0.2, 0.03), [0, 0.25, 0.35], [0.6, 0, 0]) // Sloped bow
        .add(armor, box(0.3, 0.12, 0.32, 0.04), [0, 0.39, -0.04])
        .add(dark, box(0.2, 0.04, 0.02), [0, 0.41, 0.125]) // Viewing slit
        .add(white, new THREE.SphereGeometry(0.07, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), [0.05, 0.445, -0.08])
        .add(steel, rod(0.006, 0.36), [-0.11, 0.6, -0.15])
        .add(steel, rod(0.025, 0.16), [0.13, 0.37, -0.36], ALONG_X) // Exhausts
        .add(steel, rod(0.025, 0.16), [-0.13, 0.37, -0.36], ALONG_X);
    for (const side of [-1, 1]) {
        parts
            .add(armor, box(0.17, 0.025, 0.8, 0.01), [side * 0.29, 0.275, 0]) // Track cover
            .add(headlight, rod(0.028, 0.03), [side * 0.14, 0.33, 0.4], ALONG_Z)
            .add(warning, plate(0.02, 0.05, 0.1), [side * 0.206, 0.3, 0.22])
            .add(steel, box(0.05, 0.05, 0.2, 0.01), [side * 0.19, 0.36, -0.1]);
        createBelt(0.15, 0.88, 0.12).forEach((shape) => parts.add(rubber, shape, [side * 0.29, 0.135, 0]));
    }
    parts.addTo(rover);
    [-0.3, -0.1, 0.1, 0.3].forEach((z) => (
        addAxle(rover, { x: 0.325, z, radius: 0.085, width: 0.1, tire: steel, hub: steel, lugs: 0 })
    ));
    rover.userData.wheels.forEach(({ object }) => { object.position.y = 0.135; }); // Inside the belt
}

/** A saucer on four glowing repulsors. */
function buildZephyrHover(rover) {
    const profile = [[0, 0.06], [0.2, 0.06], [0.3, 0.1], [0.4, 0.17], [0.41, 0.19], [0.36, 0.22], [0.2, 0.27], [0, 0.28]];
    const hull = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 40);
    const parts = createParts()
        .add(white, hull)
        .add(dark, new THREE.TorusGeometry(0.405, 0.012, 8, 40), [0, 0.185, 0], ALONG_Z)
        .add(glass, new THREE.SphereGeometry(0.17, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), [0, 0.255, 0.05])
        .add(aluminum, new THREE.TorusGeometry(0.17, 0.012, 8, 32), [0, 0.262, 0.05], ALONG_Z)
        .add(blueGlow, new THREE.TorusGeometry(0.385, 0.014, 8, 48), [0, 0.158, 0], ALONG_Z)
        .add(blueGlow, new THREE.TorusGeometry(0.2, 0.018, 8, 32), [0, 0.06, 0], ALONG_Z)
        .add(headlight, box(0.12, 0.018, 0.02, 0.008), [0, 0.2, 0.392])
        .add(aluminum, rod(0.005, 0.22), [0.1, 0.36, -0.2], [-0.25, 0, 0]);
    for (const x of [-0.24, 0.24]) {
        parts.add(white, box(0.02, 0.12, 0.16, 0.01), [x, 0.29, -0.24], [-0.4, 0, 0]); // Fins
        for (const z of [-0.24, 0.24]) {
            parts
                .add(dark, rod(0.06, 0.07, 0.08), [x, 0.09, z])
                .add(blueGlow, rod(0.045, 0.02), [x, 0.05, z]);
        }
    }
    const floating = parts.addTo(new THREE.Group());
    rover.add(floating);
    Object.assign(rover.userData, { isHovering: true, floatingPart: floating });
}

/** Nothing matches: two sizes of wheels, a patched hull, a crooked solar panel. */
function buildScrapper(rover) {
    createParts()
        .add(rust, box(0.4, 0.17, 0.62), [0, 0.25, 0], [0.05, 0, 0])
        .add(patch, box(0.2, 0.11, 0.24), [-0.07, 0.38, 0.14], [0, 0.12, 0]) // Cabin from another machine
        .add(glass, plate(0.15, 0.06, 0.01), [-0.055, 0.39, 0.262], [0, 0.12, 0])
        .add(rustStain, plate(0.17, 0.11, 0.01), [0.08, 0.25, 0.311], [0.05, 0, 0.1])
        .add(rustStain, plate(0.01, 0.1, 0.22), [0.2, 0.27, -0.12], [0.05, 0, 0])
        .add(patch, plate(0.012, 0.12, 0.16), [0.2, 0.25, 0.14], [0.2, 0, 0])
        .add(patch, plate(0.012, 0.1, 0.24), [-0.2, 0.25, -0.1], [-0.12, 0, 0])
        .add(fender, box(0.14, 0.11, 0.13, 0.01), [0.1, 0.38, -0.21], [0, 0.3, 0]) // Crate
        .add(solarCell, plate(0.4, 0.008, 0.26), [0.02, 0.6, -0.08], [0.3, 0.25, 0.22])
        .add(steel, plate(0.43, 0.006, 0.29), [0.02, 0.593, -0.08], [0.3, 0.25, 0.22])
        .add(steel, rod(0.012, 0.26), [0.02, 0.46, -0.08], [0, 0, 0.1])
        .add(steel, rod(0.022, 0.26), [-0.16, 0.42, -0.24], [-0.15, 0, 0]) // Exhaust
        .add(steel, rod(0.005, 0.3), [-0.13, 0.57, 0.16], [0, 0, 0.35]) // Bent antenna
        .add(headlight, rod(0.03, 0.03), [-0.13, 0.3, 0.32], ALONG_Z)
        .add(dark, rod(0.03, 0.03), [0.14, 0.33, 0.32], ALONG_Z) // Broken light
        .add(dark, new THREE.TorusGeometry(0.09, 0.009, 6, 16, Math.PI), [0.06, 0.32, 0.02], [0, 0.6, 0]) // Cable
        .add(steel, rod(0.014, 0.5), [0, 0.13, 0.24], ALONG_X)
        .add(steel, rod(0.014, 0.5), [0, 0.165, -0.23], ALONG_X)
        .addTo(rover);
    addAxle(rover, { x: 0.27, z: 0.24, radius: 0.13, hub: rust, lugs: 12 });
    addAxle(rover, { x: 0.28, z: -0.23, radius: 0.165, width: 0.14, hub: steel, lugs: 10 });
}

/** Indexed by skin id (see data/rover-skins.js). */
const SKIN_BUILDERS = [buildVanguard, buildApolloBuggy, buildGoliathTank, buildZephyrHover, buildScrapper];
const rovers = [];

/**
 * The rover of a skin, facing +z with its origin on the ground. Only one exists per skin, so remove it
 * from the scene after use but never dispose it.
 *
 * `userData` holds `wheels` ({ object, radius }, which turn with `rotation.x`), `trackOffset` (distance of
 * the wheel tracks from the middle) and `isHovering`.
 */
export function getRover(skinId) {
    if (!rovers[skinId]) {
        const rover = new THREE.Group();
        rover.userData = { wheels: [], trackOffset: 0.28, isHovering: false };
        SKIN_BUILDERS[skinId](rover);
        rovers[skinId] = rover;
    }
    return rovers[skinId];
}

/** Bobs hovering rovers up and down. Does nothing for wheeled ones. */
export function animateHover(rover) {
    const { floatingPart } = rover.userData;
    if (floatingPart) floatingPart.position.y = 0.12 + Math.sin(Date.now() * 0.003) * 0.025;
}
