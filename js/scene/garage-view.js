import * as THREE from 'three';
import { setOrbit } from './camera.js';
import { onFrame, scene } from './engine.js';
import { setLandscapeHeight } from './ground.js';
import { isOrbiting } from './pointer-controls.js';
import { animateHover, getRover } from './rover-model.js';

const FLOOR_HEIGHT = -0.85;
/** Puts the ground at the floor's height. On the board, it is at 0.5. */
const LANDSCAPE_HEIGHT = FLOOR_HEIGHT - 0.5;
const ROVER_SCALE = 4;
const TURN_SPEED = Math.PI * 2 / (40 * 60); // Radians per 60th of a second: one turn in 40 seconds

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/** Carries the rover, so that the rover itself keeps its size and pose for the board. */
const turntable = new THREE.Group();
turntable.position.y = FLOOR_HEIGHT;
turntable.scale.setScalar(ROVER_SCALE);

let rover = null;

export function showGarageRover(skinId) {
    clearGarageRover();
    rover = getRover(skinId);
    rover.position.set(0, 0, 0);
    rover.rotation.set(0, 0, 0);
    turntable.rotation.y = 0;
    scene.add(turntable.add(rover));
    setLandscapeHeight(LANDSCAPE_HEIGHT);
    setOrbit({ radius: 12, theta: Math.PI / 4, phi: Math.PI / 3 });
}

export function clearGarageRover() {
    scene.remove(turntable.clear());
    rover = null;
    setLandscapeHeight(0);
}

onFrame((step) => {
    if (!rover) return;
    animateHover(rover);
    if (!isOrbiting() && !reducedMotion.matches) turntable.rotation.y += TURN_SPEED * step;
});
