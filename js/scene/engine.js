import * as THREE from 'three';
import { camera, updateCameraAspect } from './camera.js';
import { createEnvironment } from './environment.js';
import { getQuality } from './quality.js';

const MARS_DUST_COLOR = 0xc26842;

/** Animation speeds are defined per frame at this rate. */
const REFERENCE_FPS = 60;
/** Limits the jump after a pause, such as switching browser tabs. */
const MAX_FRAME_STEP = 6;
const STATS_INTERVAL_MS = 500;

/** Always safe to add objects to, even when WebGL is unavailable and nothing is drawn. */
export const scene = new THREE.Scene();

const frameCallbacks = [];
const timer = new THREE.Timer();
const sun = createSun();
let renderer = null;
let updateStats = null;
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
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    applyQuality();
    container.appendChild(renderer.domElement);

    scene.background = new THREE.Color(MARS_DUST_COLOR);
    scene.fog = new THREE.FogExp2(MARS_DUST_COLOR, 0.012);
    scene.add(new THREE.AmbientLight(0xffffff, 1.2), sun, createEnvironment());
    if (new URLSearchParams(window.location.search).has('stats')) updateStats = createStats();

    window.addEventListener('resize', handleResize);
    requestAnimationFrame(renderFrame);
    return true;
}

/** Adjusts the renderer to the graphics setting. Call it after every change. */
export function applyQuality() {
    const { maxPixelRatio, shadowMapSize } = getQuality();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxPixelRatio));

    sun.shadow.mapSize.setScalar(shadowMapSize);
    sun.shadow.map?.dispose();
    sun.shadow.map = null; // The next frame creates one in the new size.
}

function createSun() {
    const light = new THREE.DirectionalLight(0xffddbb, 5);
    light.position.set(20, 30, -10);
    light.castShadow = true;
    Object.assign(light.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15 });
    return light;
}

/** Shows rendering costs in a corner of the page. Returns a function to call after every frame. */
function createStats() {
    const output = document.createElement('pre');
    output.className = 'stats';
    document.body.append(output);

    let frames = 0;
    let start = performance.now();
    return () => {
        frames++;
        const elapsed = performance.now() - start;
        if (elapsed < STATS_INTERVAL_MS) return;

        const { calls, triangles } = renderer.info.render;
        output.textContent = `${calls} draw calls\n${triangles} triangles\n${(elapsed / frames).toFixed(1)} ms per frame`;
        frames = 0;
        start = performance.now();
    };
}

function handleResize() {
    updateCameraAspect();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function renderFrame() {
    requestAnimationFrame(renderFrame);
    if (!isRenderingEnabled) return;

    timer.update();
    const step = Math.min(timer.getDelta() * REFERENCE_FPS, MAX_FRAME_STEP);
    frameCallbacks.forEach((callback) => callback(step));
    renderer.render(scene, camera);
    updateStats?.();
}
