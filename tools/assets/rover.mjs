// Downloads NASA's Perseverance model and makes it small enough for the game. Run: node rover.mjs
import {
    dedup, flatten, join, meshopt, palette, prune, simplify, textureCompress, transformMesh, weld
} from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { countTriangles, download, io, save } from './shared.mjs';

const SOURCE = 'https://assets.science.nasa.gov/content/dam/science/psd/mars/resources/gltf_files/25042_Perseverance.glb';

/** The original has all six wheels in one mesh. These z positions lie in the gaps between the axles. */
const REAR_LIMIT = -0.58;
const FRONT_LIMIT = 0.46;

/** The logos of NASA and JPL are protected, unlike the model. Pixel areas: left, top, width, height. */
const LOGOS = {
    arm_graphics: [[107, 276, 182, 63]],
    mars_2020_03: [[185, 894, 95, 42], [394, 840, 74, 48]],
    blade: [[18, 160, 134, 50], [888, 396, 130, 110]]
};

const document = await io.readBinary(new Uint8Array(await download(SOURCE)));
const root = document.getRoot();
const [scene] = root.listScenes();
const isWheel = (node) => node.getName().startsWith('wheel_');

/** The model faces +z, so +x is its left side. */
function getWheelName(x, z) {
    const axle = z < REAR_LIMIT ? 'rear' : z < FRONT_LIMIT ? 'middle' : 'front';
    return `wheel_${x > 0 ? 'left' : 'right'}_${axle}`;
}

/** Splits the wheels into six nodes, each centered on its own axle so that it can turn. */
function splitWheels() {
    const source = root.listNodes().find((node) => node.getName() === 'Wheels_objs');
    const mesh = source.getMesh();
    transformMesh(mesh, source.getWorldMatrix());
    source.setMesh(null);

    const wheels = new Map();
    for (const primitive of mesh.listPrimitives()) {
        const position = primitive.getAttribute('POSITION');
        const indices = primitive.getIndices().getArray();
        const trianglesByWheel = new Map();
        for (let i = 0; i < indices.length; i += 3) {
            const triangle = [...indices.slice(i, i + 3)];
            const [x, , z] = position.getElement(triangle[0], []);
            const name = getWheelName(x, z);
            if (!trianglesByWheel.has(name)) trianglesByWheel.set(name, []);
            trianglesByWheel.get(name).push(...triangle);
        }
        for (const [name, triangles] of trianglesByWheel) {
            if (!wheels.has(name)) wheels.set(name, { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9], mesh: document.createMesh(name) });
            const wheel = wheels.get(name);
            for (const index of triangles) {
                position.getElement(index, []).forEach((value, axis) => {
                    wheel.min[axis] = Math.min(wheel.min[axis], value);
                    wheel.max[axis] = Math.max(wheel.max[axis], value);
                });
            }
            const accessor = document.createAccessor().setType('SCALAR').setArray(new Uint32Array(triangles))
                .setBuffer(root.listBuffers()[0]);
            wheel.mesh.addPrimitive(primitive.clone().setIndices(accessor));
        }
    }

    for (const [name, { min, max, mesh: wheelMesh }] of wheels) {
        const center = min.map((value, axis) => (value + max[axis]) / 2);
        transformMesh(wheelMesh, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -center[0], -center[1], -center[2], 1]);
        scene.addChild(document.createNode(name).setMesh(wheelMesh).setTranslation(center));
        console.log(name.padEnd(20), 'axle at', center.map((value) => value.toFixed(3)).join(', '));
    }
    if (wheels.size !== 6) throw new Error(`Expected 6 wheels, found ${wheels.size}. Has NASA changed the model?`);
}

/** Paints over each logo with the color at the corner of its area. */
async function coverLogos() {
    for (const [name, areas] of Object.entries(LOGOS)) {
        const texture = root.listTextures().find((candidate) => candidate.getName() === name);
        if (!texture) throw new Error(`Texture ${name} is missing. Has NASA changed the model?`);
        const image = sharp(Buffer.from(texture.getImage()));
        const covers = await Promise.all(areas.map(async ([left, top, width, height]) => {
            const [r, g, b] = await image.clone().extract({ left, top, width: 1, height: 1 }).raw().toBuffer();
            return { input: { create: { width, height, channels: 3, background: { r, g, b } } }, left, top };
        }));
        texture.setImage(new Uint8Array(await image.composite(covers).toBuffer()));
    }
}

splitWheels();
await coverLogos();
await document.transform(
    dedup(),
    palette({ min: 2 }), // Plain colors share one small texture, so that their parts can be merged.
    flatten(),
    join({ filter: (node) => !isWheel(node) }),
    weld(),
    // A larger error or a smaller ratio removes the suspension struts.
    simplify({ simplifier: MeshoptSimplifier, ratio: 0.2, error: 0.01 }),
    prune(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 80 }),
    meshopt({ encoder: MeshoptEncoder, level: 'high' })
);
const parts = root.listNodes().reduce((total, node) => total + (node.getMesh()?.listPrimitives().length ?? 0), 0);
console.log(`${countTriangles(document)} triangles in ${parts} parts`);
await save('models/perseverance.glb', await io.writeBinary(document));
