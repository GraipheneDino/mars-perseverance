import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/** The first files wait until the page itself, with the menu, has loaded. */
let queue = new Promise((resolve) => {
    if (document.readyState === 'complete') resolve();
    else window.addEventListener('load', resolve, { once: true });
});

/**
 * Loads one thing after another, so that on a slow network the most visible ones arrive first.
 *
 * @template T
 * @param {() => Promise<T>} load
 * @returns {Promise<T>}
 */
export function loadInOrder(load) {
    const result = queue.then(load);
    queue = result.catch(() => {}); // A missing file must not stop the others.
    return result;
}

/** Loads a compressed model. Its geometry may use small integers with a scale in the node. */
export function loadModel(url) {
    return loadInOrder(async () => {
        const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
        return scene;
    });
}
