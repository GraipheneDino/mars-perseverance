import * as THREE from 'three';
import { TERRAIN_COLORS, TERRAIN } from '../config.js';
import { scene } from './engine.js';

const START_OPACITY = 0.6;
const DECAY_SPEED = 0.02;

const geometry = new THREE.BoxGeometry(0.08, 0.08, 0.08);
let particles = [];

export function spawnDust({ x, z }) {
    // Each particle fades on its own, so it needs its own material.
    const material = new THREE.MeshBasicMaterial({
        color: TERRAIN_COLORS[TERRAIN.SAND],
        transparent: true,
        opacity: START_OPACITY
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x + (Math.random() - 0.5) * 0.4, 0.2, z + (Math.random() - 0.5) * 0.4);
    scene.add(mesh);
    particles.push({ mesh, life: 1 });
}

export function updateDust(step) {
    for (const particle of particles) {
        const { mesh } = particle;
        particle.life -= DECAY_SPEED * step;
        mesh.position.y += 0.01 * step;
        mesh.scale.setScalar(2 - particle.life);
        mesh.material.opacity = Math.max(particle.life, 0) * START_OPACITY;
        if (particle.life <= 0) {
            scene.remove(mesh);
            mesh.material.dispose();
        }
    }
    particles = particles.filter(({ life }) => life > 0);
}
