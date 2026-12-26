import * as THREE from 'three';

const GROUND_Y = -1;

const randomBetween = (min, max) => min + Math.random() * (max - min);

function createMaterial(color, flatShading = true) {
    return new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading });
}

/** Random point on the ground, in a ring that keeps the play area clear. */
function getRandomRingPoint(minRadius, maxRadius) {
    const angle = Math.random() * Math.PI * 2;
    const radius = randomBetween(minRadius, maxRadius);
    return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius };
}

function createGround() {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), createMaterial(0x5c2a1a));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = GROUND_Y;
    ground.receiveShadow = true;
    return ground;
}

function createDunes() {
    const geometry = new THREE.SphereGeometry(1, 32, 16);
    const material = createMaterial(0x8a3820, false);

    return Array.from({ length: 20 }, () => {
        const dune = new THREE.Mesh(geometry, material);
        const { x, z } = getRandomRingPoint(40, 100);
        dune.position.set(x, -1.5, z);
        dune.scale.set(randomBetween(15, 35), randomBetween(3, 8), randomBetween(15, 35));
        dune.receiveShadow = true;
        return dune;
    });
}

function createCraters() {
    const geometry = new THREE.TorusGeometry(1, 0.15, 8, 16);
    const material = createMaterial(0x4a2216);

    return Array.from({ length: 40 }, () => {
        const crater = new THREE.Mesh(geometry, material);
        const { x, z } = getRandomRingPoint(22, 102);
        crater.position.set(x, -0.9, z);
        const scale = randomBetween(2, 7);
        crater.scale.set(scale, scale, scale * randomBetween(0.8, 1.2));
        crater.rotation.set(-Math.PI / 2, 0, Math.random() * Math.PI);
        crater.receiveShadow = true;
        return crater;
    });
}

function createMountains() {
    const geometry = new THREE.ConeGeometry(1, 1, 5);
    const material = createMaterial(0x4a1e12);

    return Array.from({ length: 45 }, () => {
        const mountain = new THREE.Mesh(geometry, material);
        const { x, z } = getRandomRingPoint(35, 135);
        mountain.scale.set(randomBetween(10, 30), randomBetween(4, 19), randomBetween(10, 30));
        mountain.position.set(x, GROUND_Y + mountain.scale.y / 2 - 1, z);
        mountain.rotation.y = Math.random() * Math.PI;
        mountain.castShadow = true;
        mountain.receiveShadow = true;
        return mountain;
    });
}

function createRocks() {
    const geometry = new THREE.DodecahedronGeometry(1, 0);
    const lightMaterial = createMaterial(0x5a2b1e);
    const darkMaterial = createMaterial(0x3b1c14);

    return Array.from({ length: 150 }, () => {
        const rock = new THREE.Mesh(geometry, Math.random() > 0.5 ? darkMaterial : lightMaterial);
        const { x, z } = getRandomRingPoint(18, 108);
        const scale = randomBetween(0.5, 3.5);
        rock.scale.set(scale, scale * randomBetween(0.6, 1.4), scale);
        rock.position.set(x, GROUND_Y + rock.scale.y * 0.4, z);
        rock.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
        rock.castShadow = true;
        rock.receiveShadow = true;
        return rock;
    });
}

/** Randomized Martian scenery surrounding the play area. */
export function createEnvironment() {
    const environment = new THREE.Group();
    environment.add(
        createGround(),
        ...createDunes(),
        ...createCraters(),
        ...createMountains(),
        ...createRocks()
    );
    return environment;
}
