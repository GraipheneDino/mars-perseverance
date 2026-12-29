import * as THREE from 'three';
import { GRID_SIZE, TERRAIN, TERRAIN_COLORS } from '../config.js';

const HALF_BOARD = GRID_SIZE / 2;

/** GLSL that adds up a term per terrain, weighted by the `ground` attribute. */
const blend = (getTerm) => [0, 1, 2].map((i) => `vGround[${i}] * ${getTerm(i)}`).join(' + ');

/**
 * Blends one texture set per terrain. Geometry needs a vec4 `ground` attribute: the shares of
 * crust, crater and sand, then ambient occlusion.
 *
 * Each color texture is divided by its own average (its smallest mipmap) and multiplied by the
 * color in TERRAIN_COLORS. So the ground always matches the 2D maps, whatever texture is used.
 *
 * @param {{ color: THREE.Texture, normal: THREE.Texture, arm: THREE.Texture }[]} sets Crust, crater, sand.
 */
export function createGroundMaterial(sets) {
    const material = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
    const uniforms = {
        colorMaps: { value: sets.map(({ color }) => color) },
        normalMaps: { value: sets.map(({ normal }) => normal) },
        armMaps: { value: sets.map(({ arm }) => arm) },
        terrainColors: {
            value: [TERRAIN.CRUST, TERRAIN.CRATER, TERRAIN.SAND].map((type) => new THREE.Color(TERRAIN_COLORS[type]))
        }
    };

    material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);

        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `#include <common>
                attribute vec4 ground;
                varying vec4 vGround;
                varying vec2 vGroundPosition;`)
            .replace('#include <begin_vertex>', `#include <begin_vertex>
                vGround = ground;
                vGroundPosition = position.xz;`);

        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `#include <common>
                uniform sampler2D colorMaps[3];
                uniform sampler2D normalMaps[3];
                uniform sampler2D armMaps[3]; // Ambient occlusion, roughness, metalness
                uniform vec3 terrainColors[3];
                varying vec4 vGround;
                varying vec2 vGroundPosition;`)
            .replace('#include <map_fragment>', `
                vec2 groundUv = vGroundPosition * 0.22; // One repeat covers 4.5 tiles.
                vec3 arm = ${blend((i) => `texture2D(armMaps[${i}], groundUv).rgb`)};
                diffuseColor.rgb = ${blend((i) => `terrainColors[${i}] * texture2D(colorMaps[${i}], groundUv).rgb
                    / max(textureLod(colorMaps[${i}], groundUv, 10.0).rgb, vec3(0.01))`)};

                // Faint tile borders, only on the board.
                vec2 toBorder = min(fract(vGroundPosition), 1.0 - fract(vGroundPosition));
                float line = 1.0 - smoothstep(0.0, max(0.022, fwidth(vGroundPosition.x)), min(toBorder.x, toBorder.y));
                float isOnBoard = step(max(abs(vGroundPosition.x), abs(vGroundPosition.y)), ${HALF_BOARD}.02);
                diffuseColor.rgb *= (1.0 - 0.32 * line * isOnBoard) * vGround.w;`)
            .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = arm.g;')
            .replace('#include <normal_fragment_maps>', `
                vec3 bump = (${blend((i) => `texture2D(normalMaps[${i}], groundUv).xyz`)}) * 2.0 - 1.0;
                // The texture's axes are world x and -z, because its UVs come from the position.
                vec3 tangent = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
                vec3 bitangent = normalize((viewMatrix * vec4(0.0, 0.0, -1.0, 0.0)).xyz);
                normal = normalize(normal * bump.z + 1.2 * (tangent * bump.x + bitangent * bump.y));`)
            .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= arm.r * vGround.w;');
    };
    return material;
}
