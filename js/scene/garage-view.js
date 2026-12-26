import { setOrbit } from './camera.js';
import { onFrame, removeAndDispose, scene } from './engine.js';
import { animateHover, createRover } from './rover-model.js';

let rover = null;

export function showGarageRover(skinId) {
    clearGarageRover();
    rover = createRover(skinId);
    rover.scale.setScalar(4);
    rover.position.y = -0.85;
    scene.add(rover);
    setOrbit({ radius: 12, theta: Math.PI / 4, phi: Math.PI / 3 });
}

export function clearGarageRover() {
    if (rover) removeAndDispose(rover);
    rover = null;
}

onFrame(() => {
    if (rover) animateHover(rover, 0.4);
});
