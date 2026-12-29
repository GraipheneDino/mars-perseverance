import * as THREE from 'three';
import { scene } from './engine.js';
import { getWorldPosition } from './coordinates.js';

function createFlatGeometry(size) {
    return new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2);
}

/**
 * Lifts differ slightly so that overlapping flat markers don't flicker. Markers skip tone mapping,
 * because they are part of the interface and must keep their exact colors.
 */
const MARKER_STYLES = {
    player: {
        geometry: createFlatGeometry(0.6),
        material: new THREE.MeshBasicMaterial({ color: 0x66fcf1, transparent: true, opacity: 0.7, toneMapped: false }),
        lift: 0.56
    },
    visited: {
        geometry: createFlatGeometry(0.6), // Raised ground next to a wider one would cut it off.
        material: new THREE.MeshBasicMaterial({
            color: 0x45a29e, transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false
        }),
        lift: 0.555
    },
    route: {
        geometry: new THREE.BoxGeometry(0.5, 0.5, 0.5),
        material: new THREE.MeshBasicMaterial({ color: 0xfce81a, transparent: true, opacity: 0.8, toneMapped: false }),
        lift: 0.75
    }
};

const markers = { player: [], visited: [], route: [] };

/** @param {'player'|'visited'|'route'} type */
export function addMarker(type, tile, terrain) {
    const { geometry, material, lift } = MARKER_STYLES[type];
    const marker = new THREE.Mesh(geometry, material);
    marker.position.copy(getWorldPosition(tile, terrain, lift));
    scene.add(marker);
    markers[type].push(marker);
}

export function removeLastMarker(type) {
    const marker = markers[type].pop();
    if (marker) scene.remove(marker);
}

export function clearMarkers() {
    for (const list of Object.values(markers)) {
        scene.remove(...list);
        list.length = 0;
    }
}

export function updateMarkers(step) {
    markers.route.forEach((marker) => { marker.rotation.y += 0.05 * step; });
}
