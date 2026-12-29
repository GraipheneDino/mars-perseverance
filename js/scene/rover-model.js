import * as THREE from 'three';

/** Materials are created per rover so that a discarded model can be disposed safely. */
function createMaterials() {
    const standard = (options) => new THREE.MeshStandardMaterial(options);
    return {
        body: standard({ color: 0xdddddd, roughness: 0.6 }),
        dark: standard({ color: 0x222222, roughness: 0.8 }),
        tire: standard({ color: 0x111111, roughness: 0.9 }),
        gold: standard({ color: 0xffaa00, metalness: 0.8, roughness: 0.2 }),
        blueGlow: standard({ color: 0x004466, emissive: 0x00ccff, toneMapped: false }),
        rust: standard({ color: 0x8b4513, roughness: 1 }),
        mast: standard({ color: 0x888888 }),
        solarPanel: standard({ color: 0x1a3c5a, roughness: 0.2, metalness: 0.8 }),
        scrapPanel: standard({ color: 0x334455, side: THREE.DoubleSide })
    };
}

function addPart(group, geometry, material, position, { castShadow = false, rotation } = {}) {
    const part = new THREE.Mesh(geometry, material);
    part.position.set(...position);
    if (rotation) part.rotation.set(...rotation);
    part.castShadow = castShadow;
    group.add(part);
}

/** Adds a left and right wheel for each axle position along the z axis. */
function addWheels(group, material, { radius, segments, offsetX, axles }) {
    const geometry = new THREE.CylinderGeometry(radius, radius, 0.1, segments);
    geometry.rotateZ(Math.PI / 2);
    for (const z of axles) {
        for (const x of [-offsetX, offsetX]) {
            addPart(group, geometry, material, [x, radius, z], { castShadow: true });
        }
    }
}

function buildVanguard(group, materials) {
    addPart(group, new THREE.BoxGeometry(0.5, 0.25, 0.7), materials.body, [0, 0.25, 0], { castShadow: true });
    addWheels(group, materials.tire, { radius: 0.12, segments: 16, offsetX: 0.32, axles: [0.25, 0, -0.25] });
    addPart(group, new THREE.CylinderGeometry(0.02, 0.02, 0.4), materials.mast, [0, 0.5, 0.25]);
    addPart(group, new THREE.BoxGeometry(0.15, 0.1, 0.1), materials.body, [0, 0.7, 0.25]);
    addPart(group, new THREE.BoxGeometry(0.45, 0.02, 0.45), materials.solarPanel, [0, 0.38, -0.05]);
}

function buildApolloBuggy(group, materials) {
    addPart(group, new THREE.BoxGeometry(0.4, 0.15, 0.6), materials.gold, [0, 0.2, 0], { castShadow: true });
    addWheels(group, materials.tire, { radius: 0.15, segments: 16, offsetX: 0.25, axles: [0.25, -0.25] });

    const dish = new THREE.CylinderGeometry(0.15, 0.05, 0.05, 12);
    addPart(group, dish, materials.body, [0, 0.4, -0.15], { rotation: [Math.PI / 4, 0, 0] });

    const rollBar = new THREE.CylinderGeometry(0.01, 0.01, 0.4);
    addPart(group, rollBar, materials.dark, [-0.15, 0.35, 0.1]);
    addPart(group, rollBar, materials.dark, [0.15, 0.35, 0.1]);
}

function buildGoliathTank(group, materials) {
    addPart(group, new THREE.BoxGeometry(0.5, 0.3, 0.6), materials.dark, [0, 0.25, 0], { castShadow: true });

    const track = new THREE.BoxGeometry(0.15, 0.2, 0.8);
    addPart(group, track, materials.tire, [-0.3, 0.1, 0], { castShadow: true });
    addPart(group, track, materials.tire, [0.3, 0.1, 0], { castShadow: true });

    addPart(group, new THREE.BoxGeometry(0.2, 0.1, 0.3), materials.body, [0, 0.45, 0.1]);
}

function buildZephyrHover(group, materials) {
    const floating = new THREE.Group();
    addPart(floating, new THREE.CylinderGeometry(0.35, 0.3, 0.2, 16), materials.body, [0, 0.4, 0], { castShadow: true });
    addPart(floating, new THREE.CylinderGeometry(0.2, 0.2, 0.05, 16), materials.blueGlow, [0, 0.25, 0]);
    group.add(floating);
    group.userData.floatingPart = floating;
}

function buildScrapper(group, materials) {
    addPart(group, new THREE.BoxGeometry(0.4, 0.2, 0.5), materials.rust, [0, 0.2, 0], { castShadow: true });
    addWheels(group, materials.tire, { radius: 0.12, segments: 8, offsetX: 0.25, axles: [0.2, -0.2] });

    const panel = new THREE.PlaneGeometry(0.5, 0.3);
    addPart(group, panel, materials.scrapPanel, [0.1, 0.5, 0], { rotation: [Math.PI / 3, Math.PI / 6, 0] });
}

/** Indexed by skin id (see data/rover-skins.js). */
const SKIN_BUILDERS = [buildVanguard, buildApolloBuggy, buildGoliathTank, buildZephyrHover, buildScrapper];

export function createRover(skinId) {
    const rover = new THREE.Group();
    SKIN_BUILDERS[skinId](rover, createMaterials());
    return rover;
}

/** Bobs hovering rovers up and down. Does nothing for wheeled ones. */
export function animateHover(rover, baseHeight = 0) {
    const { floatingPart } = rover.userData;
    if (floatingPart) floatingPart.position.y = baseHeight + Math.sin(Date.now() * 0.005) * 0.05;
}
