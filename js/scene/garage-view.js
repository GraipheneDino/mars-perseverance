import { setOrbit } from './camera.js';
import { onFrame, removeAndDispose, scene } from './engine.js';
import { setLandscapeHeight } from './ground.js';
import { animateHover, createRover } from './rover-model.js';

/** Puts the ground under the wheels of the enlarged rover. */
const GARAGE_LANDSCAPE_HEIGHT = -1.35;

let rover = null;

export function showGarageRover(skinId) {
    clearGarageRover();
    rover = createRover(skinId);
    rover.scale.setScalar(4);
    rover.position.y = -0.85;
    scene.add(rover);
    setLandscapeHeight(GARAGE_LANDSCAPE_HEIGHT);
    setOrbit({ radius: 12, theta: Math.PI / 4, phi: Math.PI / 3 });
}

export function clearGarageRover() {
    if (rover) removeAndDispose(rover);
    rover = null;
    setLandscapeHeight(0);
}

onFrame(() => {
    if (rover) animateHover(rover, 0.4);
});
