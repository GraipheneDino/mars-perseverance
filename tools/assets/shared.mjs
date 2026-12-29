import { mkdir, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);

const OUTPUT_FOLDER = new URL('../../assets/', import.meta.url);

export const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

const DOWNLOAD_LIMIT_MS = 180_000;

/** Downloads a file and rejects incomplete ones, which otherwise fail later with misleading errors. */
export async function download(url) {
    const response = await fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_LIMIT_MS) });
    if (!response.ok) throw new Error(`${response.status} for ${url}`);
    const data = Buffer.from(await response.arrayBuffer());
    const expected = Number(response.headers.get('content-length'));
    if (expected && data.length !== expected) throw new Error(`${url}: got ${data.length} of ${expected} bytes`);
    return data;
}

/** Writes a file into the game's assets folder and reports its size. */
export async function save(name, data) {
    const target = new URL(name, OUTPUT_FOLDER);
    await mkdir(new URL('.', target), { recursive: true });
    await writeFile(target, data);
    console.log(`${name.padEnd(28)} ${Math.round((await stat(fileURLToPath(target))).size / 1000)} KB`);
}

export function countTriangles(document) {
    return document.getRoot().listNodes()
        .flatMap((node) => node.getMesh()?.listPrimitives() ?? [])
        .reduce((total, primitive) => total + primitive.getIndices().getCount() / 3, 0);
}
