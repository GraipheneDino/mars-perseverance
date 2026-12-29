// Downloads and compresses the ground textures, the rock and the horizon. Run: node ground.mjs
import { dedup, meshopt, prune, simplify, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { countTriangles, download, io, save } from './shared.mjs';

const POLY_HAVEN = 'https://dl.polyhaven.org/file/ph-assets';
const JEZERO = 'https://planetarymaps.usgs.gov/mosaic/mars2020_trn/CTX/JEZ_ctx_B_soc_008_DTM_MOLAtopography_DeltaGeoid_20m_Eqc_latTs0_lon0.tif';

const TEXTURES = { crust: 'red_laterite_soil_stones', crater: 'cracked_red_ground', sand: 'red_sand' };
const MAPS = { color: { file: 'diff', quality: 80 }, normal: { file: 'nor_gl', quality: 88 }, arm: { file: 'arm', quality: 80 } };
const ROCK = 'moon_rock_03';
const ROCK_TRIANGLES = 600;

async function buildTexture(terrain, map) {
    const { file, quality } = MAPS[map];
    const id = TEXTURES[terrain];
    const source = await download(`${POLY_HAVEN}/Textures/jpg/1k/${id}/${id}_${file}_1k.jpg`);
    await save(`ground/${terrain}-${map}.webp`, await sharp(source).webp({ quality }).toBuffer());
}

async function buildRock() {
    const textures = ['diff', 'nor_gl', 'arm'].map((map) => `${ROCK}_${map}_1k.jpg`);
    const [json, bin, ...images] = await Promise.all([
        download(`${POLY_HAVEN}/Models/gltf/1k/${ROCK}/${ROCK}_1k.gltf`),
        download(`${POLY_HAVEN}/Models/gltf/8k/${ROCK}/${ROCK}.bin`),
        ...textures.map((name) => download(`${POLY_HAVEN}/Models/jpg/1k/${ROCK}/${name}`))
    ]);
    const document = await io.readJSON({
        json: JSON.parse(json),
        resources: {
            [`${ROCK}.bin`]: new Uint8Array(bin),
            ...Object.fromEntries(textures.map((name, i) => [`textures/${name}`, new Uint8Array(images[i])]))
        }
    });
    const ratio = ROCK_TRIANGLES / countTriangles(document);
    await document.transform(
        dedup(),
        weld(),
        simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.02 }),
        prune(),
        textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 80 }),
        meshopt({ encoder: MeshoptEncoder })
    );
    await save('models/rock.glb', await io.writeBinary(document));
}

/** Real elevation around Jezero Crater, as an 8-bit image: black is the lowest point, white the highest. */
async function buildHorizon() {
    const { data, info } = await sharp(await download(JEZERO))
        .raw({ depth: 'float' })
        .toBuffer({ resolveWithObject: true });
    const all = new Float32Array(data.buffer, data.byteOffset, data.length / 4);
    const heights = Float32Array.from({ length: info.width * info.height }, (_, i) => all[i * info.channels]);
    const [low, high] = heights.reduce(([min, max], h) => [Math.min(min, h), Math.max(max, h)], [Infinity, -Infinity]);
    console.log(`Jezero: ${info.width}x${info.height}, ${low.toFixed(1)} to ${high.toFixed(1)} m`);
    const pixels = Uint8Array.from(heights, (h) => Math.round((h - low) / (high - low) * 255));
    const image = sharp(pixels, { raw: { width: info.width, height: info.height, channels: 1 } });
    await save('ground/jezero.png', await image.resize(532, 504).png({ compressionLevel: 9 }).toBuffer());
}

await Promise.all([
    ...Object.keys(TEXTURES).flatMap((terrain) => Object.keys(MAPS).map((map) => buildTexture(terrain, map))),
    buildRock(),
    buildHorizon()
]);
