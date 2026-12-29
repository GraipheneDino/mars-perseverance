# Phase 2: Light

Read `docs/prompts/rules.md` first and follow it. Phase 1 must be finished: check that `index.html`
loads Three.js 0.188.0 and that `js/scene/quality.js` exists. If not, stop and tell the user.

## Goal

Replace the flat orange background and the even light with a Martian sky that lights the scene. The
player should notice long soft shadows, a bright dusty horizon, and shaded sides with a warm tint
instead of flat grey.

Look at `docs/prompts/images/target-horizon.jpg` for the sky. Its ground comes in phase 3.

## Known facts

- By day the Martian sky is butterscotch, brightest at the horizon, because dust scatters the light.
  Around the Sun it turns bluish white. (NASA/JPL: "Color Variations in the Sky at Sunset", PIA00917.)
- Three.js has a `Sky` addon. It models Earth's air and cannot make this sky. Don't use it.
- `docs/prompts/code/scene/sky.js` was tested on r188 together with the values below, also in
  this game with its old boxes. It exports
  `createSky()`, `createSkyLight(renderer)`, `SUN_DIRECTION` and `HORIZON_COLOR`.
- The default camera looks down and hardly shows the sky. This phase is therefore mostly about the
  light on the board. Judge it there first.

## Steps

### 1. Add the sky

Copy `docs/prompts/code/scene/sky.js` to `js/scene/sky.js`. Read it: it draws a gradient on the
inside of a sphere, and `createSkyLight` turns the same gradient into light for every material.

In `initEngine`, after the renderer exists:

```js
scene.add(createSky());
scene.environment = createSkyLight(renderer); // Needs the renderer, so not while the module loads
scene.environmentIntensity = 1.1;
scene.fog = new THREE.FogExp2(HORIZON_COLOR, 0.007);
```

Remove `scene.background`, `MARS_DUST_COLOR` and the ambient light. The sky's light replaces them.

In `camera.js`, raise the far plane from 200 to 400. The camera can move 50 units from the center, so
the far side of the sky (radius 180) would otherwise be cut off.

### 2. Set the sun

```js
const sun = new THREE.DirectionalLight(0xffe0c0, 3.4);
sun.position.copy(SUN_DIRECTION).multiplyScalar(30);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 10, far: 50 });
sun.shadow.normalBias = 0.03;
```

- The sun now stands about 37 degrees high (it was 53), behind the board on the right. Shadows fall
  toward the player and show the relief.
- The shadow area shrinks from 30 to 18 units, so the same shadow map looks 1.7 times sharper. The
  board with its corners needs about 15. Check that no shadow is cut off when the camera turns.
- Keep the shadow map size from `quality.js`.
- Shadows of raised sand must not hide neighboring tiles. If they do, raise the sun a little and
  change `SUN_DIRECTION`, so that sky and light stay together.

### 3. More natural terrain colors

| Terrain | Old | New |
|---|---|---|
| Crust | `#7a3b2e` | `#7d4a36` |
| Crater | `#4a2618` | `#40302a` |
| Sand | `#c86b24` | `#c8935f` |
| Boulder | `#111111` | unchanged |

This belongs to the new light. With the old colors, crust and crater become too similar: they score
15.2 and 11.7, below the limits in `rules.md`. With the new ones, they score 18.7 and 14.7, and 19.7 and
15.7 at an exposure of 1.2.

The colors are written in 15 places, and all must stay equal: `TERRAIN_COLORS` in `js/config.js` (3),
the `.learn-*` classes in `css/styles.css` (3), and `index.html` (9: the simulator legend, the builder
tools, the terrain guide). Search for the old values afterward. The guide also writes "Deep Sand" in
orange (`#d9772b`). Choose a readable color that matches the new sand.

### 4. Adjust what looks wrong

Materials now reflect the sky. Check each one, and change only what looks wrong:

- The five rovers in the garage. Metal parts (gold, solar panel, flag pole) were nearly black before
  and should now shine.
- The waypoint, the battery and the flag must still stand out clearly.
- If the whole picture looks too dark, raise `renderer.toneMappingExposure`, up to about 1.2. Don't raise
  the sun: bright sand would lose its color.
- The old scenery (hills, dunes) becomes easier to see with the thinner fog. If it looks bad, raise
  the fog to 0.01 for now. Phase 3 removes the scenery and goes back to 0.007.

## Done when

- [ ] Terrain colors meet the limits in `rules.md` in sunlight, and tiles in shadow are still recognizable.
- [ ] The simulator, the builder and the terrain guide show the same colors as the board.
- [ ] Distant ground fades into the sky without a visible edge, from every direction and zoom level.
- [ ] The sky is complete at the largest zoom (radius 50) and the lowest angle.
- [ ] No striped or detached shadows, on High and on Low.
- [ ] No sudden brightness change when switching between the menu, the game and the garage.
- [ ] Frame rate within the budget. The sky's light is computed once, at the start.
- [ ] The version without WebGL still works.
