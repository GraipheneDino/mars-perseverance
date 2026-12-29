import * as THREE from 'three';
import { GRID_SIZE, TERRAIN, TERRAIN_COLORS } from '../config.js';

const HALF_BOARD = GRID_SIZE / 2;

/**
 * GLSL that adds the textures of one terrain, if it has a share in this pixel. Most pixels show a single
 * terrain, so this skips two thirds of the texture reads. Inside a condition, textures need explicit
 * gradients. The last mipmap of a color texture is its average.
 */
const addTerrain = (i) => `
    if (vGround[${i}] > 0.0) {
        arm += vGround[${i}] * textureGrad(armMaps[${i}], groundUv, gradientX, gradientY).rgb;
        bump += vGround[${i}] * textureGrad(normalMaps[${i}], groundUv, gradientX, gradientY).xyz;
        groundColor += vGround[${i}] * terrainColors[${i}]
            * textureGrad(colorMaps[${i}], groundUv, gradientX, gradientY).rgb
            / max(textureLod(colorMaps[${i}], groundUv, 10.0).rgb, vec3(0.01));
    }`;

/**
 * Blends one texture set per terrain. Geometry needs a vec4 `ground` attribute: the shares of
 * crust, crater and sand, then ambient occlusion.
 *
 * Each color texture is divided by its own average (its smallest mipmap) and multiplied by the
 * color in TERRAIN_COLORS. So the ground always matches the 2D maps, whatever texture is used.
 *
 * @param {{ color: THREE.Texture, normal: THREE.Texture, arm: THREE.Texture }[]} sets Crust, crater, sand.
 * @param {object} controls Their values can change later.
 * @param {{ value: number }} controls.borderStrength How dark the tile borders are, from 0 to 1.
 * @param {{ value: number }} controls.textureStrength From 0, plain colors, to 1.
 * @param {{ value: THREE.Texture }} controls.trackMap Covers the board. Its alpha is the depth of the wheel tracks.
 * @param {{ value: THREE.Texture }} controls.routeMap Covers the board. Drawings that ignore light and shadow.
 */
export function createGroundMaterial(sets, controls) {
    const material = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
    const uniforms = {
        ...controls,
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
                uniform float borderStrength;
                uniform float textureStrength;
                uniform sampler2D trackMap;
                uniform sampler2D routeMap;
                varying vec4 vGround;
                varying vec2 vGroundPosition;`)
            .replace('#include <map_fragment>', `
                vec2 groundUv = vGroundPosition * 0.22; // One repeat covers 4.5 tiles.
                vec2 gradientX = dFdx(groundUv);
                vec2 gradientY = dFdy(groundUv);
                vec3 arm = vec3(0.0);
                vec3 bump = vec3(0.0);
                vec3 groundColor = vec3(0.0);
                ${[0, 1, 2].map(addTerrain).join('')}
                vec3 plainColor = mat3(terrainColors[0], terrainColors[1], terrainColors[2]) * vGround.xyz;
                diffuseColor.rgb = mix(plainColor, groundColor, textureStrength);
                arm = mix(vec3(1.0, 0.92, 0.0), arm, textureStrength);
                bump = mix(vec3(0.5, 0.5, 1.0), bump, textureStrength);

                // Around the board, the same texture at another scale hides that it repeats.
                float broadShare = 0.6 * textureStrength * smoothstep(6.0, 14.0, length(vGroundPosition));
                if (broadShare > 0.0) {
                    vec2 broadUv = groundUv.yx * 0.17;
                    vec3 broad = textureGrad(colorMaps[0], broadUv, gradientX.yx * 0.17, gradientY.yx * 0.17).rgb
                        / max(textureLod(colorMaps[0], broadUv, 10.0).rgb, vec3(0.01));
                    diffuseColor.rgb *= mix(vec3(1.0), broad, broadShare);
                }

                // Tile borders, only on the board.
                vec2 toBorder = min(fract(vGroundPosition), 1.0 - fract(vGroundPosition));
                float line = 1.0 - smoothstep(0.0, max(0.035, 1.5 * fwidth(vGroundPosition.x)), min(toBorder.x, toBorder.y));
                float isOnBoard = step(max(abs(vGroundPosition.x), abs(vGroundPosition.y)), ${HALF_BOARD}.035);
                diffuseColor.rgb *= (1.0 - borderStrength * line * isOnBoard) * vGround.w;
                vec2 boardUv = vGroundPosition / ${GRID_SIZE}.0 + 0.5;
                diffuseColor.rgb *= 1.0 - 0.75 * isOnBoard * texture2D(trackMap, boardUv).a;`)
            .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = arm.g;')
            .replace('#include <normal_fragment_maps>', `
                bump = bump * 2.0 - 1.0;
                // The texture's axes are world x and z, because its UVs come from the position.
                vec3 tangent = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
                vec3 bitangent = normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
                normal = normalize(normal * bump.z + 1.2 * (tangent * bump.x + bitangent * bump.y));`)
            .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= arm.r * vGround.w;')
            // After lighting and tone mapping, so that the routes keep the colors of the interface.
            .replace('#include <tonemapping_fragment>', `
                #include <tonemapping_fragment>
                vec4 route = texture2D(routeMap, boardUv);
                gl_FragColor.rgb = mix(gl_FragColor.rgb, route.rgb, route.a * isOnBoard);`);
    };
    return material;
}
