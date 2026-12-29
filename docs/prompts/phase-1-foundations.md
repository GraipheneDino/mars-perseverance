# Phase 1: Foundations

Read `docs/prompts/rules.md` first and follow it.

## Goal

Move from Three.js r128 (2021) to r188 with correct color handling, and add a graphics setting. The
game should look about the same as before, with softer highlights. Later phases build on this.

Not in this phase: sky, textures, new models, merging draw calls. Phase 3 replaces the 100 tiles and
256 scenery objects, so optimizing them now would be wasted.

## Known facts

Tested with this project:

- The game runs on r188 without code changes, but it becomes about three times darker. Since r152
  colors are converted properly, and since r155 light intensities use physical units.
- `THREE.Clock` is deprecated. `THREE.Timer` replaces it: call `timer.update()` once per frame, then
  `timer.getDelta()` returns seconds.
- `PCFSoftShadowMap` was removed. `PCFShadowMap` is now soft.
- jsDelivr serves minified files, but `three.module.min.js` still imports the large `three.core.js`.
  The second line of the import map below redirects that. Download: 162 KB compressed instead of 382.
- Speed before the change, sector 1 at 1280x800: 252 draw calls, 10,970 triangles, 1.4 ms of CPU time.

## Steps

### 1. Upgrade Three.js

Replace the import map in `index.html`:

```json
{
    "imports": {
        "three": "https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.min.js",
        "https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.core.js": "https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.core.min.js",
        "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/"
    }
}
```

In the browser's network log, only one `three.core` file may load, the minified one. Two copies
would break `instanceof` checks.

In `js/scene/engine.js`, use `Timer` and `PCFShadowMap`. Keep the behavior of `onFrame`: steps in
60ths of a second, limited by `MAX_FRAME_STEP`.

### 2. Colors and light

In `initEngine`:

- `renderer.toneMapping = THREE.ACESFilmicToneMapping`, exposure 1. ACES was compared with AgX and
  Neutral, and it keeps the terrain types furthest apart. AgX looks washed out and Neutral too orange.
- Ambient light 1.2 and sun 5. These values came closest to the old look.

Set `toneMapped: false` on the materials in `path-markers.js`: they are interface elements and must
keep their exact colors. Check the glowing parts too (waypoint, battery, hover rover).

The sky background and the fog may differ slightly at the horizon now. Phase 2 replaces both.

### 3. Graphics setting

Create `js/scene/quality.js`, without a Three.js import so that Node can test it:

| | Low | Medium (default) | High |
|---|---|---|---|
| Highest pixel ratio | 1 | 1.5 | 2 |
| Shadow map size | 1024 | 2048 | 2048 |

- Save the choice with `loadValue`/`saveValue` under a new key in `STORAGE_KEYS`
  (`GRAPHICS_QUALITY: 'marsGraphicsQuality'`). An unknown saved value falls back to Medium.
- Apply a change at once, without a reload. To resize shadows, set `sun.shadow.mapSize`, dispose
  `sun.shadow.map` and set it to null.
- Add a labeled `<select>` next to the Rover Garage button in `index.html`, styled like the other
  selects. Hide it when WebGL is missing.

Later phases add rows to this table. Don't prepare for them now.

### 4. Measuring

With `?stats` in the address, show a small fixed read-out: draw calls, triangles, and the average
time between frames, updated twice per second. Use `renderer.info`; about 15 lines in `engine.js`
are enough. Without `?stats` it must cost nothing. Every later phase uses it.

## Done when

- [ ] `npm test` passes, including a new test for the quality setting (default, saved, invalid value).
- [ ] The console shows no deprecation warnings.
- [ ] Terrain colors meet the limits in `rules.md`, and the before and after screenshots look alike.
- [ ] Changing the quality visibly changes the sharpness at once and survives a reload.
- [ ] The Lab, the garage, the builder and the version without WebGL still work. To test the last
      one, start Chrome with `--disable-gpu --disable-software-rasterizer`, and confirm that the
      message appears.
- [ ] `?stats` numbers for all three settings are in your report.
