# Rules for every phase

You are improving the look of a 3D browser game that is already live. Read this page, then do only
the phase you were given.

## The project

A rover drives over a 10x10 grid on Mars. The player draws a route and compares its battery cost
with search algorithms. Plain ES modules, no build step, Three.js from a CDN through an import map
in `index.html`. Read `README.md` and all of `js/scene/` (about 850 lines) before you change anything.

```sh
npm start   # http://127.0.0.1:8080
npm test    # Tests of the game logic. They do not cover js/scene.
```

## What must not change

- **Gameplay.** The cost of each terrain, the path rules, the scores, and drawing with mouse, touch
  and arrow keys.
- **`js/core`, `js/research`, `engine/`** and the results of the Benchmark Lab. `APP_VERSION` stays
  as it is: it marks changes in research results, and graphics don't affect them.
- **The Lab pauses rendering** with `setRenderingEnabled(false)`, so that measurements are fair.
  Anything that animates, loads or plays sound must respect it.
- **The game works without WebGL.** `initEngine` then returns false, `driveRover` completes at once,
  and the 2D views keep working. Never touch the renderer while a module loads.
- **`MarsPerseveranceRover.html`**, the original version. Do not edit it.
- **Readable terrain.** A player must recognize crust, crater, sand and boulder at a glance, from the
  default camera, on a phone, and with color blindness. When realism and readability conflict,
  readability wins.

## How to write the code

If the ponytail plugin is active, follow it. If not, these are its main rules:

- Make the smallest complete change. Reuse what the project has, then the browser, then Three.js.
- No new runtime dependency, and no options, layers or settings that the phase doesn't ask for.
- Mark a deliberate shortcut with `// shortcut: <limit>, <when to improve it>`.
- Never save code on input checks, error handling that protects data, security or accessibility.
- Add one small test for logic that isn't trivial and can run in Node (no Three.js import).
- Match the style of `js/scene`: named constants with units, short JSDoc, no abbreviations.

Delete the code that your change replaces.

## Checking your work

Look at the game yourself. Tests alone cannot tell whether it looks right. Use a temporary script
outside the repository with `playwright-core` and the installed Chrome:

```js
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11'] }); // Windows: real GPU
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', (error) => console.log('ERROR', error)); // Also log console warnings.
await page.goto('http://127.0.0.1:8080/');
await page.evaluate(() => localStorage.setItem('marsUnlockedLevels', JSON.stringify([...Array(16).keys()].slice(1))));
await page.reload();
await page.locator('#level-grid h3').nth(14).click(); // Sector 15: every terrain, 16 boulders
```

Take the same screenshots before and after, and compare them side by side:

1. Sector 2 and sector 15 at 1280x800.
2. Sector 15 at 390x844 (phone).
3. The garage (`#btn-open-garage`).
4. A low camera angle: drag the background upward.

Then play one sector completely: draw a route, run the evaluation, watch the drive and the AI
playback, reach the score. Also draw with the arrow keys, open the Lab and come back, and check that
the console shows no errors or new warnings.

**Terrain colors.** Average a 16x12 pixel area at the center of every tile, in all sectors, without
boulders and markers. Compute the centers with `getWorldPosition(...).project(camera)`: a guessed
position easily hits the dark gap between two tiles. Take the median color of each type. In OKLab
(times 100), the smallest distance between crust, crater and sand must be at least **16**, and at least
**13** with simulated protanopia, deuteranopia and tritanopia (Machado 2009, severity 1, applied to
linear RGB). That is the level of the game before phase 1 (16.2 and 13.2). Phase 1 reaches 17.1 and 14.3,
phase 2 reaches 19.7 and 15.7, and phase 3 reaches 18.4 and 14.7. Also check that every tile is closest to the color of its own type.

**Speed.** Measure alone, with nothing else using the graphics chip: two browsers at once make the
numbers useless. Budgets on a laptop with integrated graphics (AMD Radeon 740M), 1280x800, Medium:

| | Budget |
|---|---|
| Frame rate | 60 fps, also while driving |
| Draw calls | below 200 |
| Triangles | below 500,000, shadows included |
| Files in `assets/` | below 6 MB together |
| Blocking work when a sector opens | below 100 ms |

In the trial, halving the triangles hardly changed the frame time (10.9 to 10.4 ms). The number of
pixels matters more, so lower the pixel ratio first when it is slow.

## Finishing

- Update `README.md` where it no longer matches.
- Do not commit or push unless the user asks.
- Report briefly: what changed on screen, before and after screenshots, the measurements in a table,
  what you skipped or could not check, and anything the user must decide.
