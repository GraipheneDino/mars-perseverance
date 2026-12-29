import * as THREE from 'three';
import { TERRAIN, TERRAIN_COLORS } from '../config.js';
import { scene } from './engine.js';

const CAPACITY = 80;
const LIFETIME = 90; // In 60ths of a second
const START_SIZE = 0.16; // Tiles
const GROWTH = 3; // Final size, as a multiple of the first
const MAX_OPACITY = 0.45;
const RISE_SPEED = 0.0025; // Tiles per 60th of a second
const WIND = { x: -0.002, z: 0.0008 };

/** Dust has no surface that light could fall on, so its color includes the usual sunlight. */
const DUST_COLOR = new THREE.Color(TERRAIN_COLORS[TERRAIN.SAND]).multiplyScalar(1.4);

const vertexShader = `
attribute vec2 look; // Size in tiles, opacity
uniform float viewportHeight;
varying float vOpacity;
void main() {
    vOpacity = look.y;
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewPosition;
    gl_PointSize = look.x * projectionMatrix[1][1] * viewportHeight * 0.5 / -viewPosition.z;
}`;

const fragmentShader = `
uniform vec3 color;
varying float vOpacity;
void main() {
    float softness = 1.0 - smoothstep(0.1, 0.5, length(gl_PointCoord - 0.5));
    gl_FragColor = vec4(color, vOpacity * softness);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}`;

const uniforms = { color: { value: DUST_COLOR }, viewportHeight: { value: 1 } };
const geometry = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.BufferAttribute(new Float32Array(CAPACITY * 3), 3))
    .setAttribute('look', new THREE.BufferAttribute(new Float32Array(CAPACITY * 2), 2));
const cloud = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false
}));
cloud.frustumCulled = false; // Its bounds change all the time.
cloud.visible = false;
const bufferSize = new THREE.Vector2();
cloud.onBeforeRender = (renderer) => { uniforms.viewportHeight.value = renderer.getDrawingBufferSize(bufferSize).y; };
scene.add(cloud);

/** `age` counts up to LIFETIME. */
let particles = [];

/** @param {THREE.Vector3} position Where a wheel stirs up dust. */
export function spawnDust({ x, y, z }) {
    if (particles.length === CAPACITY) particles.shift();
    const scatter = () => (Math.random() - 0.5) * 0.12;
    particles.push({ x: x + scatter(), y: y + START_SIZE / 3, z: z + scatter(), age: 0 });
}

export function updateDust(step) {
    if (particles.length === 0 && !cloud.visible) return;

    const { position, look } = geometry.attributes;
    particles = particles.filter((particle) => (particle.age += step) < LIFETIME);
    particles.forEach((particle, i) => {
        particle.x += WIND.x * step;
        particle.y += RISE_SPEED * step;
        particle.z += WIND.z * step;
        const progress = particle.age / LIFETIME;
        position.setXYZ(i, particle.x, particle.y, particle.z);
        look.setXY(i, START_SIZE * THREE.MathUtils.lerp(1, GROWTH, Math.sqrt(progress)), MAX_OPACITY * (1 - progress) ** 1.5);
    });
    position.needsUpdate = true;
    look.needsUpdate = true;
    geometry.setDrawRange(0, particles.length);
    cloud.visible = particles.length > 0;
}

export function clearDust() {
    particles = [];
    cloud.visible = false;
}
