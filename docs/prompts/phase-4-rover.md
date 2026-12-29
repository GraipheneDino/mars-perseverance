# Phase 4: Rover

Read `docs/prompts/rules.md` first and follow it. Phases 1 to 3 must be finished: check that
`js/scene/ground-shape.js` and `assets/models/perseverance.glb` exist. If not, stop and tell the user.

## Goal

The standard rover becomes NASA's Perseverance. It accelerates and brakes, follows curves instead of
turning on the spot, tilts with the ground, turns its wheels, and leaves tracks and dust. The other
four rovers keep their character but look like real machines.

Look at `docs/prompts/images/target-route.jpg` for the model, its size, and the tracks behind it.

## Known facts

**NASA's model.** The original has 11.7 MB, 199,309 triangles and 249 separate parts. All six wheels
are one mesh, so they cannot turn. `tools/assets/rover.mjs` solves this. Its result was tested:

- `assets/models/perseverance.glb` has 1 MB, 60,383 triangles and 53 parts. It looks the same
  as the original in the garage. Stronger simplification removes the front suspension struts.
- Wheels are nodes named `wheel_left_front`, `wheel_left_middle`, `wheel_left_rear`, and the same for
  `right`. Each has its axle at its origin, so it rolls forward with a growing `rotation.x`.
- It faces +z, like the old rovers, so `lookAt` works. Its origin is on the ground, between the wheels.
- Size in its own units: 2.70 wide, 2.23 tall, 4.22 long. Wheel radius 0.2625.
- At scale **0.26** it is 0.70 wide and 1.10 long, about one tile. The arm then reaches slightly into
  the next tile and can touch a boulder there. Try 0.24 if that is disturbing.

**License.** NASA's models are generally free to use, as long as nothing suggests that NASA endorses the
product. Its logos are protected, so `rover.mjs` already covers those of NASA and JPL in the textures.
Don't add them back. Source: https://www.nasa.gov/nasa-brand-center/images-and-media/

**Trap:** `removeAndDispose` frees the geometry and materials of a rover, because every rover used to
have its own. The loaded model is shared, so it must not be disposed with the level.

## Steps

### 1. Load the model

The file is ready. Only run `rover.mjs` again if the model itself must change.

`createRover(skinId)` returns at once today, and `showLevel` depends on that. Keep it so: return a
group with the old simple Vanguard, and replace its content when the model has arrived. If loading
fails, the simple one stays. Load the file only when skin 0 is shown for the first time.

All meshes cast and receive shadows. If the shadows cost too much, let only the body and the wheels
cast them.

### 2. Driving

Rewrite `updateDrive` in `level-view.js`:

- **Path.** Within each tile, drive along a quadratic curve from the middle of the entry side to the
  middle of the exit side, with the tile's center as the control point. The rover turns smoothly and
  never leaves the tiles that the player drew. The first and last tile are half a tile, from or to the
  center. Turning back within one tile cannot happen, because routes never repeat a tile.
- **Speed.** Accelerate during the first 1.5 tiles and brake during the last 1.5. Keep the limit of
  about 6 seconds for long routes (`MAX_DRIVE_STEPS`).
- **Height and tilt.** Read `sampleGround` below the four outer wheels. At scale 0.26 they are 0.59
  apart lengthwise and 0.55 crosswise. Set `rotation.order = 'YXZ'`. The body's height is their
  average, `rotation.x = -atan2(front - rear, 0.59)` and `rotation.z = atan2(left - right, 0.55)`. The
  model's left side is +x. Smooth both angles over about 8 steps, so that bumps don't shake it.
- **Wheels.** Turn them by distance / wheel radius (0.2625 × scale). In curves, the outer wheels turn
  faster; skip this unless it looks wrong.
- **End.** `onComplete` must still run exactly once, and not at all if the player leaves or resets.
  At the end the rover stands on the center of the last tile.

The other wheeled rovers use the same movement. The hovering one tilts less and has no tracks.

### 3. Wheel tracks

Draw them into a canvas that the ground's material reads. This costs no extra objects:

```js
const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 512 });
const context = canvas.getContext('2d');
context.scale(512 / GRID_SIZE, 512 / GRID_SIZE); // 1 unit = 1 tile, (0, 0) is the board's corner
const trackMap = new THREE.CanvasTexture(canvas);
trackMap.flipY = false; // So that down in the canvas is +z in the world
```

In `ground-material.js`, add `uniform sampler2D trackMap;` and, after the tile borders:

```glsl
vec2 boardUv = vGroundPosition / 10.0 + 0.5;
diffuseColor.rgb *= 1.0 - 0.7 * isOnBoard * texture2D(trackMap, boardUv).a;
```

- While driving, add a short black line behind each side, 0.09 wide, 0.28 left and right of the
  center. In the trial, a strength of 0.55 was hard to see on crust, and dashes shorter than 0.05
  disappeared. For a tread pattern, use dashes of 0.05 with gaps of 0.03.
- Tracks are deepest in sand. Vary the line's opacity: sand 0.9, crater 0.7, crust 0.45.
- Set `needsUpdate` only in frames that drew something.
- Clear the canvas when the player resets, retries or changes the sector.

### 4. Dust

Rewrite `dust.js` as one `THREE.Points` object with a fixed pool of 80 particles: a soft round shape
made in the shader, one opacity and size per particle, no texture file, one draw call.

- Dust rises behind the wheels: much on sand, little on crater floors, a trace on crust. On Mars it
  is fine and settles slowly. Let each cloud grow to about 3 times its size within 1.5 seconds while
  it fades, drifting slightly to one side.
- Color: `TERRAIN_COLORS` of sand, a little lighter. It must also be lit like the scene, so compare it
  in sunlight. Highest opacity about 0.35, `depthWrite: false`.
- Keep `spawnDust` and `updateDust`. Dust must not hide the route.

### 5. The other four rovers

In `rover-model.js`, keep the shapes and names that players know from `rover-skins.js`. Improve them
within about 40 lines each:

- Rounded edges with `RoundedBoxGeometry` (`three/addons/geometries/RoundedBoxGeometry.js`).
- Believable materials: bare metal has metalness 1 and roughness 0.3 to 0.5; paint has metalness 0 and
  roughness 0.5 to 0.7; rubber has roughness 0.95. The sky from phase 2 gives metal its reflections.
- Wheels with treads and hubs, in named groups with the axle at the origin, so that they turn too.
- A few details that explain the machine: suspension, antenna, camera, cables, rust stains.
- Merge parts with the same material (`BufferGeometryUtils.mergeGeometries`). At most 15 draw calls
  per rover.

### 6. Garage

Show every rover at a similar size, standing on the ground, with its wheels touching it. Turn it
slowly (about 40 seconds per turn), but stop while the player drags. With `prefers-reduced-motion`,
don't turn it.

## Done when

- [ ] In a slow video or 10 screenshots of one drive, the wheels touch the ground, turn at the right
      speed (no sliding), and the rover faces its direction.
- [ ] The rover never drives over a tile that is not on the route, also in zigzag routes.
- [ ] Leaving, resetting and retrying during a drive leaves no rover, dust, track or error behind.
- [ ] Switching between all five rovers 20 times does not increase `renderer.info.memory`.
- [ ] With the model's file blocked, the game works with the simple rover.
- [ ] The longest possible route still takes about 6 seconds.
- [ ] Without WebGL, the score still appears right after "Run Evaluation".
- [ ] Budgets met on Medium while driving on sand, the most expensive moment.
- [ ] The README credits "3D model: NASA/JPL-Caltech" with a link to
      https://science.nasa.gov/resource/mars-perseverance-rover-3d-model/
