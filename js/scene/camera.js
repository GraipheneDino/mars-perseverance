import * as THREE from 'three';

export const MOBILE_BREAKPOINT = 768;
const ORBIT_SPEED = 0.005;
const RADIUS_RANGE = [5, 50];
const PHI_RANGE = [0.1, Math.PI / 2.1]; // Stay above the ground.

/** Corners of the box enclosing the grid, the rover and most of the relay. */
const GRID_CORNERS = [-5, 5].flatMap((x) => [-0.5, 1.5].flatMap((y) => [-5, 5].map((z) => [x, y, z])));

const isMobile = window.innerWidth < MOBILE_BREAKPOINT;
const DEFAULT_PHI = isMobile ? 0.8 : 0.7;

/** Spherical position around the origin, which the camera always faces. */
const orbit = {
    radius: isMobile ? 22 : 16,
    theta: 0,
    phi: DEFAULT_PHI
};

export const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 400);
applyOrbit();

function applyOrbit() {
    camera.position.setFromSphericalCoords(orbit.radius, orbit.phi, orbit.theta);
    camera.lookAt(0, 0, 0);
}

export function setOrbit({ radius, theta, phi }) {
    Object.assign(orbit, { radius, theta, phi });
    applyOrbit();
}

/** Bounds of the grid on screen, in pixels. */
function getGridBounds() {
    camera.updateMatrixWorld();
    const points = GRID_CORNERS.map((corner) => new THREE.Vector3(...corner).project(camera));
    const xs = points.map(({ x }) => ((x + 1) / 2) * window.innerWidth);
    const ys = points.map(({ y }) => ((1 - y) / 2) * window.innerHeight);
    return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

/**
 * Zooms and shifts the view so that the whole grid fits an area of the screen that no UI covers.
 *
 * @param {{ left: number, right: number, top: number, bottom: number }} area In pixels.
 */
export function frameGrid(area) {
    camera.clearViewOffset();

    let bounds;
    for (let radius = 12; radius <= RADIUS_RANGE[1]; radius += 0.5) {
        setOrbit({ ...orbit, radius });
        bounds = getGridBounds();
        const fitsWidth = bounds.right - bounds.left <= area.right - area.left;
        const fitsHeight = bounds.bottom - bounds.top <= area.bottom - area.top;
        if (fitsWidth && fitsHeight) break;
    }

    const offsetX = (bounds.left + bounds.right - area.left - area.right) / 2;
    const offsetY = (bounds.top + bounds.bottom - area.top - area.bottom) / 2;
    const { innerWidth: width, innerHeight: height } = window;
    camera.setViewOffset(width, height, offsetX, offsetY, width, height);
}

/** Restores the default viewing angle, centered on the screen. */
export function resetView() {
    camera.clearViewOffset();
    setOrbit({ ...orbit, theta: 0, phi: DEFAULT_PHI });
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
