# Phase 5: Finish

Read `docs/prompts/rules.md` first and follow it. Phases 1 to 4 must be finished: check that
`js/scene/ground.js` exists and `js/scene/rover-model.js` loads `perseverance.glb`. If not, stop and tell the user.

## Goal

Make the last artificial objects fit the scene, add quiet sound, and check the whole game on slow
devices. The steps are independent and sorted by value. If something has to be dropped, drop it from
the end.

Look at `docs/prompts/images/target-route.jpg` for the painted route.

## Steps

### 1. Paint the route on the ground

Today every step adds a floating square, a flat tile or a spinning cube. Draw all of them into one
canvas that the ground's material shows, like the wheel tracks. This was tested: the line follows
every slope and adds no draw calls.

Create the canvas like the one for the tracks in phase 4, but with `colorSpace = THREE.SRGBColorSpace`. In
`ground-material.js`:

```glsl
// Replaces '#include <opaque_fragment>'. After the lighting, so that shadows don't darken it.
vec4 route = texture2D(routeMap, boardUv);
outgoingLight = mix(outgoingLight, route.rgb * 1.3, route.a * isOnBoard);
#include <opaque_fragment>
```

- **Explored tiles:** squares of 0.88, `rgba(69, 162, 158, 0.35)`.
- **Player's route:** a line through the tile centers, `#66fcf1`, 0.12 wide, round corners, on a dark
  outline (`rgba(11, 12, 16, 0.75)`, 0.2 wide). Without the outline it is hard to see on sand. Mark
  the first tile and the current end with a dot, because the player continues from there.
- **Algorithm's route:** the same in `#fce81a`. Both routes often share tiles. Shift them apart by
  0.09 to each side, so that both stay visible.

Keep the interface of `path-markers.js` (`addMarker`, `removeLastMarker`, `clearMarkers`), so that
`game.js` doesn't change. Store the tiles in lists, and redraw the canvas at most once per frame when
something changed: playback adds a tile every 20 ms.

The boulders stand on the ground and cover parts of the route behind them. Check at low angles that
players can still follow their line.

### 2. Better pickups and goal

Keep the colors, because the terrain guide explains them. Update its small icons if shapes change.

- **Science Core:** a sealed metal sample tube, like those that Perseverance leaves on the ground,
  upright, with a glowing blue band.
- **Battery:** a small battery pack with metal ends and a green charge light.
- **Comm Relay (goal):** the flag becomes a small mast with a dish and a slowly blinking red light. It
  must stay visible behind boulders and at 390 px width.
- Each stands on the ground, has a soft ring of light around it, and turns slowly. With
  `prefers-reduced-motion`, nothing turns or blinks.
- Remove a pickup with a short effect when the rover passes it. `game.js` already marks these tiles
  with `isWaypoint` and `isBattery`. Bring them back on retry.

### 3. Loading

The menu hides most of the loading, and phases 3 and 4 already have simple replacements, so don't add
a loading screen. Do this instead:

- Start loading after the menu is visible, the ground first, then the rock, then the rover.
- Fade from the plain colors to the textures within half a second, so that nothing jumps.
- Test with the network limited to 1.6 Mbit/s ("Slow 4G"): the first sector must be playable right
  after the menu appears.

### 4. Sound

Off by default. Add a labeled button in the header, with `aria-pressed`, and save the choice.

- Create the sounds with the Web Audio API, without files. **Wind:** filtered noise, very low, slowly
  changing. **Motor:** a quiet low hum with a little noise, following the rover's real speed, silent
  when parked. **Pickup:** one short soft tone.
- Browsers only allow sound after a click, so create the `AudioContext` when the button is pressed.
- Silence while the Lab is open and while the tab is hidden: suspend the context.
- NASA published real recordings from Perseverance, but no direct download link was found. If the user
  wants them, they can supply the files:
  https://www.nasa.gov/missions/mars-2020-perseverance/hear-sounds-from-mars-captured-by-nasas-perseverance-rover/

### 5. Final image effects

**Only on High.** In the trial, these effects raised the frame time from 17 to 24 ms on integrated
graphics, so Low and Medium must not even load the files.

```js
const target = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, target);
composer.setPixelRatio(renderer.getPixelRatio()); // With its own target, the composer starts at a ratio of 1.
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(width, height), 0.25, 0.5, 1.5));
composer.addPass(new OutputPass()); // Applies the tone mapping and the color space
```

- `samples: 4` smooths edges, so no extra smoothing pass is needed.
- The bloom should only touch the Sun and glowing parts. In the trial, it also made the hills paler.
  Raise the last value, the threshold, until they look as they do without it.
- Resize the composer with the window, and set its pixel ratio when the setting changes.
- `GTAOPass`, `SSAOPass` and `SAOPass` no longer exist in r188. The ground already has its own soft
  shadows in the corners. Don't add a library for this.
- Darken the screen corners slightly with a CSS gradient over the canvas, on all settings. It costs
  almost nothing. It must not block the pointer.

Compare High with and without the effects. If most people would not notice them, leave them out and
say so.

### 6. Credits

Add a small "Credits" link below the sector list that opens a dialog, and the same text in the README:

- 3D model of Perseverance: NASA/JPL-Caltech. NASA does not endorse this game.
- Elevation of Jezero Crater: USGS Astrogeology Science Center.
- Textures and rock: Poly Haven (CC0).

Follow the existing dialogs for focus and the Escape key.

### 7. Check the whole game

- Every sector from 1 to 15: open it, look at it from the default camera, and check that start, goal,
  pickups and all terrain types are visible.
- All measurements from `rules.md` for Low, Medium and High, at 1280x800 and 390x844.
- A phone, limited processor speed (4 times slower): Low must reach 30 fps.
- Keyboard only: choose a sector, draw, evaluate, close the score.
- 20 minutes of opening and leaving sectors by script: memory and frame time must not grow. Run it in
  the background while you do other checks that don't measure speed.
- The Lab's results: run the same seed before and after this phase and compare the exported files.
  Only the timings may differ.
- Under a subfolder, as on GitHub Pages (`/mars-perseverance/`): no missing files.

## Done when

- [ ] All checks in step 7 pass, with the numbers in your report.
- [ ] Player's and algorithm's route are distinguishable on every terrain and with color blindness.
- [ ] No sound plays before the player asks for it.
- [ ] `assets/` is below 6 MB, and the README is up to date.
- [ ] Your report shows sector 15 before phase 1 (see `git log` for the last commit before it) and
      now, side by side.

Then ask the user whether to delete `docs/prompts/`, because it has served its purpose.
