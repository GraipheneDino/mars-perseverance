import { orbitBy, zoomBy } from './camera.js';
import { getTileAt } from './level-view.js';

const WHEEL_ZOOM_SPEED = 0.015;
const PINCH_ZOOM_SPEED = 0.05;
const DRAW_SAMPLE_DISTANCE = 6; // Pixels

let isCameraDragged = false;

/** Whether the player is turning the camera right now. */
export function isOrbiting() {
    return isCameraDragged;
}

function getTouchDistance([a, b]) {
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
}

/**
 * Translates canvas input into camera movement and path drawing.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {object} handlers
 * @param {() => boolean} handlers.isZoomEnabled
 * @param {() => boolean} handlers.isOrbitLocked
 * @param {() => boolean} handlers.isDrawing
 * @param {(tile: object) => void} handlers.onTilePress May start a drawing.
 * @param {(tile: object) => void} handlers.onTileDraw The pointer is over a tile while drawing.
 * @param {() => void} handlers.onDrawEnd The pointer was released while drawing.
 * @param {() => void} handlers.onDrawCancel A second finger turned the gesture into a pinch.
 */
export function setupPointerControls(canvas, handlers) {
    let lastPosition = { x: 0, y: 0 };
    let lastTouchDistance = null;

    function startOrbit({ clientX, clientY }) {
        isCameraDragged = true;
        lastPosition = { x: clientX, y: clientY };
    }

    function continueOrbit({ clientX, clientY }) {
        orbitBy(clientX - lastPosition.x, clientY - lastPosition.y);
        lastPosition = { x: clientX, y: clientY };
    }

    /** Fast movements skip pixels between events, so visit every tile along the way. */
    function drawTo({ clientX, clientY }) {
        const { x, y } = lastPosition;
        const samples = Math.ceil(Math.hypot(clientX - x, clientY - y) / DRAW_SAMPLE_DISTANCE);
        for (let i = 1; i <= samples && handlers.isDrawing(); i++) {
            const progress = i / samples;
            const tile = getTileAt(x + (clientX - x) * progress, y + (clientY - y) * progress);
            if (tile) handlers.onTileDraw(tile);
        }
        lastPosition = { x: clientX, y: clientY };
    }

    canvas.addEventListener('pointerdown', (event) => {
        lastPosition = { x: event.clientX, y: event.clientY };
        const tile = getTileAt(event.clientX, event.clientY);
        if (tile) handlers.onTilePress(tile);
        if (!handlers.isDrawing() && !handlers.isOrbitLocked()) startOrbit(event);
    });

    canvas.addEventListener('pointermove', (event) => {
        if (isCameraDragged) {
            continueOrbit(event);
            return;
        }
        if (handlers.isDrawing()) drawTo(event);
    });

    // On window, so releasing the pointer over the UI also ends the gesture.
    window.addEventListener('pointerup', () => {
        if (isCameraDragged) isCameraDragged = false;
        else if (handlers.isDrawing()) handlers.onDrawEnd();
    });

    canvas.addEventListener('wheel', (event) => {
        if (!handlers.isZoomEnabled()) return;
        event.preventDefault();
        zoomBy(event.deltaY * WHEEL_ZOOM_SPEED);
    }, { passive: false });

    canvas.addEventListener('touchstart', ({ touches }) => {
        if (touches.length === 2) {
            isCameraDragged = false;
            handlers.onDrawCancel();
            lastTouchDistance = getTouchDistance(touches);
        } else if (touches.length === 1 && !handlers.isDrawing()) {
            startOrbit(touches[0]);
        }
    }, { passive: true });

    canvas.addEventListener('touchmove', (event) => {
        const { touches } = event;
        if (isCameraDragged && touches.length === 1) {
            event.preventDefault();
            continueOrbit(touches[0]);
        } else if (touches.length === 2 && lastTouchDistance !== null) {
            event.preventDefault();
            const distance = getTouchDistance(touches);
            zoomBy((lastTouchDistance - distance) * PINCH_ZOOM_SPEED);
            lastTouchDistance = distance;
        }
    }, { passive: false });

    canvas.addEventListener('touchend', ({ touches }) => {
        if (touches.length < 2) {
            lastTouchDistance = null;
            isCameraDragged = false;
        }
    });
}
