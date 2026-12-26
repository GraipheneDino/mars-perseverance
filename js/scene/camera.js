import * as THREE from 'three';

const MOBILE_BREAKPOINT = 768;
const ORBIT_SPEED = 0.005;
const RADIUS_RANGE = [5, 50];
const PHI_RANGE = [0.1, Math.PI / 2.1]; // Stay above the ground.

const isMobile = window.innerWidth < MOBILE_BREAKPOINT;

/** Spherical position around the origin, which the camera always faces. */
const orbit = {
    radius: isMobile ? 22 : 16,
    theta: 0,
    phi: isMobile ? 0.8 : 0.7
};

export const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 200);
applyOrbit();

function applyOrbit() {
    camera.position.setFromSphericalCoords(orbit.radius, orbit.phi, orbit.theta);
    camera.lookAt(0, 0, 0);
}

export function setOrbit({ radius, theta, phi }) {
    Object.assign(orbit, { radius, theta, phi });
    applyOrbit();
}

/** Orbits by a pointer movement in pixels. */
export function orbitBy(deltaX, deltaY) {
    orbit.theta -= deltaX * ORBIT_SPEED;
    orbit.phi = THREE.MathUtils.clamp(orbit.phi - deltaY * ORBIT_SPEED, ...PHI_RANGE);
    applyOrbit();
}

/** Positive values zoom out. */
export function zoomBy(delta) {
    orbit.radius = THREE.MathUtils.clamp(orbit.radius + delta, ...RADIUS_RANGE);
    applyOrbit();
}

export function updateCameraAspect() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
}
