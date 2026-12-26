import * as THREE from 'three';
import { camera, updateCameraAspect } from './camera.js';
import { createEnvironment } from './environment.js';

const MARS_DUST_COLOR = 0xc26842;
const MAX_PIXEL_RATIO = 2;

/** Animation speeds are defined per frame at this rate. */
const REFERENCE_FPS = 60;
/** Limits the jump after a pause, such as switching browser tabs. */
const MAX_FRAME_STEP = 6;

/** Always safe to add objects to, even when WebGL is unavailable and nothing is drawn. */
export const scene = new THREE.Scene();

const frameCallbacks = [];
const clock = new THREE.Clock();
let renderer = null;
let isRenderingEnabled = true;

export function isWebGLAvailable() {
    return renderer !== null;
}

/** Pauses or resumes animation and drawing. The last frame stays visible. */
export function setRenderingEnabled(isEnabled) {
    isRenderingEnabled = isEnabled;
}

/** The rendering canvas, or null if WebGL is unavailable. */
export function getCanvas() {
    return renderer?.domElement ?? null;
}

/**
 * Registers a function to run before each frame is drawn. It receives the elapsed time in
 * 60ths of a second, so that animations run at the same speed on every display.
 *
 * @param {(step: number) => void} callback
 */
export function onFrame(callback) {
    frameCallbacks.push(callback);
}

/** Removes an object and frees its GPU resources. Only for objects that share none with others. */
export function removeAndDispose(object) {
    scene.remove(object);
    object.traverse((child) => {
        child.geometry?.dispose();
        child.material?.dispose();
    });
}

/**
 * Creates the renderer and starts the render loop.
 *
 * @param {HTMLElement} container
 * @returns {boolean} False if WebGL is unavailable.
 */
export function initEngine(container) {
    try {
        renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch (error) {
        console.error('WebGL initialization failed:', error);
        return false;
    }

    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    scene.background = new THREE.Color(MARS_DUST_COLOR);
    scene.fog = new THREE.FogExp2(MARS_DUST_COLOR, 0.012);
    scene.add(...createLights(), createEnvironment());

    window.addEventListener('resize', handleResize);
    requestAnimationFrame(renderFrame);
    return true;
}

function createLights() {
    const ambient = new THREE.AmbientLight(0xffffff, 0.5);

    const sun = new THREE.DirectionalLight(0xffddbb, 1.2);
    sun.position.set(20, 30, -10);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15 });

    return [ambient, sun];
}

function handleResize() {
    updateCameraAspect();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function renderFrame() {
    requestAnimationFrame(renderFrame);
    if (!isRenderingEnabled) return;

    const step = Math.min(clock.getDelta() * REFERENCE_FPS, MAX_FRAME_STEP);
    frameCallbacks.forEach((callback) => callback(step));
    renderer.render(scene, camera);
}
