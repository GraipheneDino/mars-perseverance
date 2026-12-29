import * as THREE from 'three';

/** Points at the Sun: low enough for visible relief, high enough to light every tile. */
export const SUN_DIRECTION = new THREE.Vector3(16, 15, -12).normalize();

/** Linear RGB. The fog uses it too, so that distant ground fades into the sky. */
export const HORIZON_COLOR = new THREE.Color().setRGB(0.62, 0.36, 0.2);

/** The camera moves up to 50 units from the center, so its far plane must be beyond 230. */
const SKY_RADIUS = 180;

const vertexShader = `
varying vec3 vDirection;
void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const fragmentShader = `
uniform vec3 sunDirection;
uniform vec3 horizonColor;
uniform float discBrightness;
varying vec3 vDirection;

void main() {
    vec3 direction = normalize(vDirection);
    float sunAngle = max(dot(direction, sunDirection), 0.0);

    // Dust makes the horizon bright and the zenith dark.
    vec3 color = mix(horizonColor, vec3(0.23, 0.135, 0.085), pow(max(direction.y, 0.0), 0.45));
    // Fine dust scatters blue light forward: a wide warm glow with a bluish-white core.
    color += vec3(0.20, 0.15, 0.11) * pow(sunAngle, 4.0) + vec3(0.29, 0.32, 0.36) * pow(sunAngle, 24.0);
    color += discBrightness * vec3(12.0, 11.0, 10.0) * smoothstep(0.99985, 0.99994, sunAngle);
    // Below the horizon: light reflected by the ground.
    color = mix(color, vec3(0.17, 0.075, 0.04), smoothstep(0.0, -0.12, direction.y));

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}`;

function createSkyMesh(discBrightness) {
    const material = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
            sunDirection: { value: SUN_DIRECTION },
            horizonColor: { value: HORIZON_COLOR },
            discBrightness: { value: discBrightness }
        },
        vertexShader,
        fragmentShader
    });
    return new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS, 32, 16), material);
}

/** The visible sky. */
export function createSky() {
    return createSkyMesh(1);
}

/** The light that the sky casts on every object, for `scene.environment`. */
export function createSkyLight(renderer) {
    const generator = new THREE.PMREMGenerator(renderer);
    // Without the Sun's disc: the DirectionalLight already adds it, and it would leave bright speckles.
    const skyScene = new THREE.Scene().add(createSkyMesh(0));
    const { texture } = generator.fromScene(skyScene, 0, 0.1, SKY_RADIUS * 2);
    generator.dispose();
    return texture;
}
