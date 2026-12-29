import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const paint = (color, options) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...options });
const metal = (color, roughness = 0.4) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 1 });

export const MATERIALS = {
    white: paint(0xe4e0d8),
    dark: paint(0x2c2f30),
    armor: paint(0x59604f, { roughness: 0.7 }),
    warning: paint(0xe0a010),
    fabric: paint(0xb8a48a, { roughness: 1, side: THREE.DoubleSide }),
    fender: paint(0xc8742c, { side: THREE.DoubleSide }),
    rust: paint(0x8b4a22, { roughness: 1 }),
    rustStain: paint(0x5a2c14, { roughness: 1 }),
    patch: paint(0x5f7f86, { roughness: 0.8 }),
    rubber: paint(0x1c1b1a, { roughness: 0.95 }),
    solarCell: paint(0x1f4a78, { roughness: 0.25, side: THREE.DoubleSide }),
    glass: paint(0x16384c, { roughness: 0.08 }),
    aluminum: metal(0xc9ccce),
    gold: metal(0xffbe4a, 0.32),
    steel: metal(0x85888a, 0.5),
    // Without tone mapping, the glow keeps its color.
    blueGlow: paint(0x004466, { emissive: 0x00ccff, toneMapped: false }),
    headlight: paint(0x665c40, { emissive: 0xffe8b0, toneMapped: false })
};

/**
 * Collects shapes and merges those of the same material, so that a detailed rover needs few draw calls.
 *
 * @returns {{ add: Function, addTo: (group: THREE.Object3D) => THREE.Object3D }}
 */
export function createParts() {
    const geometries = new Map();
    const parts = {
        /** Rotations are in radians, applied before the position. */
        add(material, geometry, position = [0, 0, 0], rotation = [0, 0, 0]) {
            const placed = (geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(
                new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotation)).setPosition(...position)
            );
            geometries.set(material, [...(geometries.get(material) ?? []), placed]);
            return parts;
        },
        addTo(group) {
            for (const [material, list] of geometries) {
                const mesh = new THREE.Mesh(mergeGeometries(list), material);
                mesh.castShadow = true;
                mesh.receiveShadow = true;
                group.add(mesh);
            }
            return group;
        }
    };
    return parts;
}

/**
 * Adds a pair of wheels on one axle. They turn together with `object.rotation.x`.
 *
 * @param {THREE.Group} rover
 * @param {{ x: number, z: number, radius: number, width?: number, tire?: THREE.Material,
 *     hub?: THREE.Material, lugs?: number }} options `x` is the distance of each wheel from the middle.
 */
export function addAxle(rover, {
    x, z, radius, width = 0.12, tire = MATERIALS.rubber, hub = MATERIALS.aluminum, lugs = 16
}) {
    const sideways = [0, 0, Math.PI / 2];
    const parts = createParts();
    for (const side of [-x, x]) {
        parts
            .add(tire, new THREE.CylinderGeometry(radius * 0.92, radius * 0.92, width, 28), [side, 0, 0], sideways)
            .add(hub, new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width * 1.06, 20), [side, 0, 0], sideways)
            .add(MATERIALS.dark, new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, width * 1.3, 10), [side, 0, 0], sideways);
        for (let i = 0; i < lugs; i++) {
            const angle = i / lugs * Math.PI * 2;
            const lug = new THREE.BoxGeometry(width * 1.04, radius * 0.12, radius * 0.16).translate(0, radius * 0.94, 0);
            parts.add(tire, lug, [side, 0, 0], [angle, 0, 0]);
        }
        for (let i = 0; i < 5; i++) {
            const spoke = new THREE.BoxGeometry(width * 1.14, radius * 0.4, radius * 0.09).translate(0, radius * 0.36, 0);
            parts.add(MATERIALS.dark, spoke, [side, 0, 0], [i / 5 * Math.PI * 2, 0, 0]);
        }
    }
    const axle = parts.addTo(new THREE.Group());
    axle.position.set(0, radius, z);
    rover.add(axle);
    rover.userData.wheels.push({ object: axle, radius });
}
