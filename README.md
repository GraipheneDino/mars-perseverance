# Mars Perseverance Rover

**[Play it in your browser](https://graiphenedino.github.io/mars-perseverance/)**

A 3D puzzle game about pathfinding. Draw a route for the rover across a 10x10 Martian grid, then
compare its battery drain with A*, Dijkstra, Greedy BFS, BFS, DFS or a random walk. It also has a
2D algorithm simulator, a level builder, a garage of rover skins, and a Benchmark Lab for comparing
the algorithms in reproducible experiments.

## Controls

Drag from the rover to draw, or use the arrow keys. Drag back (or press Backspace) to undo, and
continue an unfinished path from its last tile. Drag the background to orbit; scroll or pinch to
zoom. Efficiency compares your battery drain with the best possible route, and 80% unlocks the
next sector.

Sound is off until you press the Sound button in the header.

## Running

The app uses ES modules, which browsers only load over HTTP, so opening `index.html` directly from
disk does not work. With [Node.js](https://nodejs.org) 20 or later:

```sh
npm start   # serves the folder and opens the game
npm test    # runs the unit tests
npm run benchmark -- --help   # runs experiments from the command line
```

The compiled engine is included, so there is no build step and any static host can serve the folder
as is. Three.js, Tailwind CSS and the font load from CDNs, so an internet connection is required.

If the game runs slowly, choose a lower Graphics setting on the start page. Add `?stats` to the address
to see draw calls, triangles and the time per frame.

## Structure

```
index.html      Markup for every view and modal
css/styles.css  Styles that Tailwind utilities don't cover
js/main.js      Entry point: starts the engine and each UI module
js/config.js    Shared constants: terrain, limits, storage keys
js/data/        Levels, simulator maps, algorithm articles, rover skins
js/core/        Game logic. No DOM or Three.js, so it runs in Node. Includes the compiled engine
js/research/    Benchmark Lab: benchmark, statistics, export. Also runs in Node
engine/         Rust source of the engine: searches, route planning, map generation
js/scene/       Three.js: engine, sky, ground, rocks, camera, level, rovers, pickups, pointer input. Also sound
js/ui/          One module per view or modal, plus the router, drawing and shared helpers
assets/         Ground textures, rock, elevation data and rover model
tools/          Command-line benchmark, and tools/assets/, which rebuilds the assets
docs/           Research guide
tests/          Unit tests for js/core, js/research and the parts of js/scene without Three.js
```

`js/ui/router.js` switches between views. Each view registers an `onEnter` and `onLeave` hook, and
`onLeave` must clean up whatever the view started (timers, 3D objects).

## Engine

Searches, route planning and map generation are written in Rust and compiled to WebAssembly
(`js/core/engine.wasm`). `js/core/wasm.js` loads it. Everything else is JavaScript.

To change the engine, install [Rust](https://rustup.rs) and a C compiler, which `cargo test` needs
for linking. `engine/rust-toolchain.toml` pins the Rust version, because another one would build a
different `engine.wasm`. After every edit, run on Linux, macOS or WSL:

```sh
cd engine
cargo test
cargo clippy --all-targets
sh build.sh   # compiles and replaces js/core/engine.wasm
```

Commit `engine.wasm` together with the source. `npm test` checks the compiled engine, including that
its results have not changed since version 1.1.0.

## Assets and credits

The game includes its finished assets. They load one after another once the menu is visible. Until then,
the game shows plain colors and simple rocks.
To change one, edit the scripts in `tools/assets/`, which have their own dependencies, and rebuild it:

```sh
cd tools/assets
npm install
node ground.mjs   # ground, rock and hills: downloads the sources and writes to assets/
node rover.mjs    # the standard rover
```

The ground textures and the rock come from [Poly Haven](https://polyhaven.com) (CC0). The hills show
real elevation data of Jezero Crater from the USGS Astrogeology Science Center.

The standard rover is NASA's Perseverance. 3D model:
[NASA/JPL-Caltech](https://science.nasa.gov/resource/mars-perseverance-rover-3d-model/). NASA does not
endorse this game, and `rover.mjs` covers its logos.

`js/scene/ground-material.js` colors the textures with `TERRAIN_COLORS`, so the ground always matches
the 2D maps.

## Tests and publishing

GitHub runs `.github/workflows/ci.yml` on every push. It tests the app and the engine, and checks
that `engine.wasm` was built from the current source. If everything passes on `main`, it publishes
the game.

## Research

[docs/RESEARCH.md](docs/RESEARCH.md) explains the method, every metric and its limits, and walks
through an example study.

## Common changes

- **Add a sector:** append it to `js/data/levels.js` with the next `id`, and add its expected cost
  to `tests/route-planner.test.js`.
- **Add a rover skin:** add it to `js/data/rover-skins.js` and add its builder at the same index in
  `js/scene/rover-model.js`. `js/scene/rover-parts.js` has the materials and wheels.
- **Change the score needed to unlock a sector:** edit `PASSING_SCORE` in `js/config.js`.
- **Start fresh on every visit:** set `RESTORE_PROGRESS` to `false` in `js/config.js`.
