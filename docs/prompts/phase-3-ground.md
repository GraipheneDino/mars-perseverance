# Phase 3: Ground

Read `docs/prompts/rules.md` first and follow it. Phases 1 and 2 must be finished: check that
`js/scene/quality.js` and `js/scene/sky.js` exist. If not, stop and tell the user.

This is the largest phase and the one that matters most, because the board fills the screen. Work in
the order below: the game stays playable after every step.

## Goal

Replace the 100 boxes with one continuous piece of ground: raised sand, sunken craters, scattered
stones, dark boulders with real shapes, and the hills around Jezero Crater on the horizon.

Look at `docs/prompts/images/target-board.jpg` and `target-horizon.jpg`. They show a trial made with
the code below. Match or beat them.

## Known facts

**Ready code** in `docs/prompts/code/scene/`, tested together on r188. Read it before you copy it.

| File | What it does |
|---|---|
| `ground-shape.js` | `sampleGround(grid, x, z)`: height and terrain shares at any point |
| `ground-mesh.js` | `createBoardGeometry(grid)` (about 50 ms), `createPlainGeometry(grid, getElevation)` (about 20 ms), `loadElevation(url)` |
| `ground-material.js` | `createGroundMaterial(sets)`: blends three texture sets and draws faint tile borders |

**The key idea of the material.** Each texture is divided by its own average color, then multiplied by
the color in `TERRAIN_COLORS`. So the texture only adds detail, and the ground always has the colors
of the 2D maps. Never replace this with the plain texture: all three textures are similarly dark
brown, and players could not tell the terrain types apart.

**Assets**, already built in `docs/prompts/code/built/`: nine textures (1.9 MB together), a rock
(55 KB, 600 triangles), and real elevation data of Jezero (117 KB). `ground.mjs` in
`docs/prompts/code/assets/` made them. Textures and rock come from Poly Haven (CC0, free for any use),
the elevation from USGS.

**Traps** found in the trial:

- Scattered rocks landed on the board when they were kept out of a circle. The board is a square, and
  its corners reach 7.07 from the center. Test `Math.max(Math.abs(x), Math.abs(z)) < 6` instead.
- The rock file stores its scale in its node, because its geometry is compressed. For an
  `InstancedMesh`, multiply every instance matrix by the mesh's `matrixWorld`, or the rocks get a
  wrong size. The rock is about 0.11 units wide, so scale it by the size you measure.
- 500 rocks added 600,000 triangles, because shadows draw them twice. 150 look just as good.
- Three.js hides objects with `visible = false`, but the raycaster still finds them. Step 3 uses this.

## Steps

### 1. Add the assets

1. Move `docs/prompts/code/built/` to `assets/`, so that `assets/ground/crust-color.webp` exists. Leave
   `models/perseverance.glb` in there for phase 4.
2. Move `docs/prompts/code/assets/` to `tools/assets/`. These scripts rebuild the files. They have their
   own `package.json`, so the game stays free of dependencies. You only need them to change an asset:
   `npm install`, then `node ground.mjs`, which writes to `assets/`. It downloads about 20 MB, so a
   slow connection can end in a timeout. Then run it again.
3. In `.github/workflows/ci.yml`, change the publish step to `cp -r index.html css js assets site`.
   Do it now: without it, the published game would miss its textures.

### 2. The ground

1. Export `TERRAIN_HEIGHTS` from `coordinates.js`, then copy the three files to `js/scene/`. The
   ground uses those heights, so the rover and the markers sit on it without changes. In the middle
   of a tile, the surface differs from them by at most 0.03.
2. Add `js/scene/ground.js`, which owns the material, the textures and the two meshes. Suggested
   interface: `createGround()` for `initEngine`, and `showBoard(grid)` for `level-view.js`.
3. Start with 1x1 textures so that nobody waits: color `(128,128,128)`, normal `(128,128,255)`, ARM
   `(255,235,0)`. Because of the division by the average, this already shows the exact terrain
   colors. Swap in the real textures when they arrive. If loading fails, keep the plain ones and log
   a warning: the game stays fully playable.
4. Texture settings: `RepeatWrapping`, anisotropy 8, and `SRGBColorSpace` for the color textures only.
5. The board casts and receives shadows; the plain only receives them.
6. `showLevel` builds a new board geometry and disposes the old one. `clearLevel` shows a board made
   of crust only, without tile borders (add a uniform for their strength, 0.32 or 0).
7. Until the elevation image arrives, use a flat plain: `() => 0`.

Remove the ground, dunes, craters and mountains from `environment.js`. The fog density should be 0.007.

### 3. Picking tiles

Drawing depends on `getTileAt`, which casts a ray at the tile boxes. Keep the boxes and set
`mesh.visible = false` in `addTileMesh`. That one line keeps drawing exactly as it was. Hidden meshes
need no shadows and no colors, so remove `TERRAIN_MATERIALS`.

Don't cast rays at the ground itself. It has 51,200 triangles, and drawing casts many rays per second.

Raise the two flat markers in `path-markers.js` by 0.05, because the ground is no longer perfectly
flat. Shrink the visited marker from 0.8 to 0.6: a wider one is cut off by raised ground next to it.
Phase 5 replaces both.

### 4. Rocks

Use two `InstancedMesh` objects with the geometry of `rock.glb`, loaded with `GLTFLoader` and
`setMeshoptDecoder(MeshoptDecoder)` from `three/addons/libs/meshopt_decoder.module.js`.

- **Boulders:** one per boulder tile, about 0.92 wide, 1.35 times as tall, random rotation around the
  vertical axis, material color `0x5a4238`. Set their number for each level.
- **Scattered rocks:** 60 on Low, 150 on Medium, 250 on High (a new row in `quality.js`), color
  `0x9a6248`. Mostly small (0.1 to 0.6), a few up to 2.3 far from the board. Denser near the board.
- Place each rock at `sampleGround(...).height`, sunk by about 5% of its size. Beyond 18 units the
  ground also rises with the elevation data, so either stay below that distance or add the same term.
- Until the file arrives, show the old dodecahedra as boulders. A boulder must never be invisible.

Remove the old rocks from `environment.js`. If only a call or two is left there, move them and delete
the file.

### 5. Garage

The garage shows the rover at the center, 4 times larger, where the ground used to be at −1. Now the
ground there is at 0.5. Put everything that belongs to the landscape in one group, and lower that
group by 1.35 while the garage is open. The rover and the camera then stay as they are. Restore it in
`clearGarageRover`.

### 6. Improve on the trial

In order of importance. Stop when the budget or your judgment says so:

1. Sand areas look like flat slabs with straight sides. Make their slopes gentler, and let their
   surface swell slightly toward the middle, without changing the height at tile centers.
2. Boulders are nearly black on their shaded side. Brighten the color until their shape is visible,
   but keep them clearly darker than craters.
3. The texture repeats visibly on the plain at low angles. Mixing in the same texture at another
   scale (for example 0.037) usually hides it.

## Done when

- [ ] Terrain colors meet the limits in `rules.md`. The trial reached 14.7 and 11.4.
- [ ] From the default camera, someone who doesn't know the level can name the terrain of any tile.
      Check borders in sectors 2, 12 and 15.
- [ ] `getTileAt` returns the same tile as before for a grid of at least 200 screen points in sector
      15. Record the results before you start.
- [ ] Drawing works with mouse, touch and keyboard, also quickly across several tiles.
- [ ] Opening ten sectors in a row does not increase `renderer.info.memory.geometries` or `textures`.
- [ ] With the network blocked for `assets/`, the game is playable and shows the right colors.
- [ ] Budgets met on Medium. The trial, without the interface, had 117 draw calls and 446,000
      triangles with NASA's rover included.
- [ ] Custom sectors from the builder show the right ground.
- [ ] The README describes `assets/`, `tools/assets/` and how to rebuild the files, and names the
      sources: Poly Haven (CC0) and "USGS Astrogeology Science Center".
