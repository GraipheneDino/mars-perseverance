# Research guide

How the Benchmark Lab works, what its numbers mean, and what they can and cannot show.

## Quick start

In the app, open **Benchmark Lab**, choose the settings and press **Run Benchmark**. Runs are saved
in that browser only. Export them to keep or share them.

From the command line, with the same results and files:

```sh
npm run benchmark -- --help
npm run benchmark -- --seed study1 --maps random,maze --sizes 10,20,50 --count 100
```

## Method

Every algorithm solves every map, so comparisons are paired. A *condition* is one combination of map
type, size and, for random boulders, boulder density. Each condition is analyzed on its own.

**Algorithms.** All six share one implementation of graph search, written in Rust and compiled to
WebAssembly, and differ only in which waiting tile they expand next. All stop when they expand the
goal and move in four directions.

| Algorithm | Expands next | Guarantee |
|---|---|---|
| A* | Lowest cost so far + Manhattan distance to the goal | Cheapest route |
| Dijkstra | Lowest cost so far | Cheapest route |
| Greedy BFS | Lowest Manhattan distance to the goal | None |
| BFS | Oldest | Fewest steps |
| DFS | Newest | None |
| Random Search | A random one | None |

Ties are broken in favor of the oldest entry. A*, Dijkstra, Greedy BFS and Random Search update a
tile when they find a cheaper way to it; BFS and DFS do not. Random Search is not a random walk: it
never visits a tile twice. It is run once per map, with a fixed seed.

**Maps.** Generated maps are square, with the start at the top left and the goal at the bottom right.
Entering a tile costs 1 (crust), 3 (crater) or 5 (sand). Boulders are impassable.

| Type | Contents |
|---|---|
| Open plain | 85% crust, 10% crater, 5% sand |
| Random boulders | 0% to 35% boulders (default 25%). The rest is 60% crust, 20% crater, 20% sand |
| Maze | Depth-first maze with 10% of the remaining walls opened, so that routes differ |
| Dune field | Round dunes of sand with crater rims, on crust with 5% boulders |
| Campaign sectors | The game's 15 sectors, always 10x10 |

Unsolvable maps are discarded and redrawn, so results apply to solvable maps only.

**Boulder density.** The denser the boulders, the more maps are discarded, and the less typical the
remaining ones are. Share of random maps that were unsolvable in a separate test:

| Boulders | 0% | 10% | 20% | 25% | 30% | 35% | 40% (not offered) |
|---|---|---|---|---|---|---|---|
| Discarded | 0% | 2–4% | 14–17% | 26–32% | 49–50% | 67–78% | 84–99% |

Maps with the same index and size share their seed at every density. More density then mostly adds
boulders to the same map, unless it was redrawn. Compare densities as paired data, not as
independent samples. The Lab's own tests only compare algorithms within one density.

**Campaign sectors** can have a mandatory stop and batteries that refund 10. The planner tries every
set of batteries in every order and chains one search per leg. A route may not cross itself, so
algorithms without guarantees can fail. The reference cost is the A* plan. An exhaustive search
confirmed it as the best possible for all 15 sectors. Check again if you edit them.

**Timing.** Only the search is timed, not map creation or analysis. After a warm-up, each algorithm
is timed in batches of at least 2 ms, because browsers round their clocks. The order of maps, and of
algorithms in each round, is random. The reported time is the median over the rounds. The app stops
drawing the 3D scene while the Lab is open.

## Columns of `records.csv`

One row per algorithm and map. Empty cells mean "not available".

| Column | Meaning |
|---|---|
| `run_id`, `app_version`, `seed` | Identify the run |
| `map_type`, `size`, `map_index`, `map_seed` | Identify the map. For campaign sectors, `map_index` is the sector |
| `boulder_pct` | Boulder density. Empty for map types without this setting |
| `algorithm`, `is_solved` | The algorithm, and whether it found a route |
| `optimal_cost`, `cost` | Cost of the reference route and of the route found |
| `excess_pct` | How far `cost` is above `optimal_cost`, in percent |
| `steps` | Moves in the route |
| `evaluated` | Tiles expanded: the main measure of search effort |
| `generated` | Entries added to the frontier (the list of waiting tiles) |
| `peak_frontier` | Most entries waiting at once |
| `peak_memory` | Most records held at once: waiting entries plus discovered tiles. A count, not bytes |
| `time_ms`, `time_min_ms`, `time_max_ms` | Median, fastest and slowest batch, per search |
| `time_batch_size` | Searches per batch |

In campaign sectors, `evaluated`, `generated` and the times cover all combinations the planner tried.

`summary.csv` has the descriptive statistics and `tests.csv` the pairwise tests, for every condition
and metric. `run.json` holds the complete run, with its settings and environment.

## Statistics

- **Median and 95% confidence interval.** The interval uses binomial order statistics and assumes no
  distribution. It needs at least 6 maps.
- **`median_difference_pct`** is the median, over the maps, of the difference relative to the second
  algorithm. It is empty if that algorithm ever has the value 0, as in `excess_pct`.
- **Wilcoxon signed-rank test**, two-sided, on the maps that both algorithms solved. Equal pairs are
  dropped. It is exact for up to 50 pairs without ties, otherwise a normal approximation with tie
  and continuity corrections.
- **Effect size**: matched-pairs rank-biserial correlation, from -1 (first always lower) to 1.
- **Holm's correction** covers the algorithm pairs within one condition and metric. If you draw
  conclusions from several conditions or metrics together, correct for those too.

The results were compared with SciPy 1.17 on 1,560 tests from a real run. The largest difference in a
p-value was below 0.0000001.

## Map viewer

The Lab redraws any map of a run with every algorithm's route and searched tiles, and saves it as an
image. Maps where the algorithms differ most come first. They help to explain a result, but they are
not typical, so say how you picked a map when you show one.

## Reproducing a run

The same app version, seed and settings give identical records on any machine, except for the times.
This was checked between Chrome and Node.js. Report all three, or share `run.json`.

If you change an algorithm or a map generator, raise the version in `js/config.js` and
`package.json`. Results of different versions should not be mixed.

Version 1.3.0 added boulder density. At the default of 25%, all results are identical to 1.2.0.

Version 1.2.0 moved the engine from JavaScript to Rust. Every column except the times is identical to
version 1.1.0, which was checked on 39,366 maps, searches, plans and records. Searches are
2 to 8 times faster, so never compare times between the two.

## Limits

- **Times are the weakest evidence.** They describe this Rust code, compiled to WebAssembly, on one
  machine. In two identical runs in a row, median times differed by up to 9% on 50x50 maps and up to
  15% on 20x20. Prefer `evaluated` and `cost`. For timing studies, use larger maps, close other programs, and
  repeat the whole run.
- **Small p-values are easy to get.** You can generate as many maps as you like, so almost any
  difference becomes significant. Judge the median difference and its interval, not only p.
- **The maps are artificial.** Results may not carry over to real terrain, to other ways of placing
  obstacles, or to diagonal movement.
- **The campaign has only 15 hand-made sectors.** They are not a random sample, so treat tests on
  them as descriptive.
- **`excess_pct` in campaign sectors** includes battery refunds, which lower the reference cost and
  so raise the percentage.
- **The Lab records no data about players.** A study with people would need its own consent process
  and usually approval from an ethics board.

## Example study: map size

**Question.** How much search effort does A* save over Dijkstra, and does the saving grow with map
size?

**Design.** 100 maps in each of 12 conditions. Metric: `evaluated`. Timing off.

```sh
npm run benchmark -- --seed example --algorithms astar,dijkstra --maps open,random,maze,dunes --sizes 10,20,50 --count 100 --repeats 0
```

**Results.** Median tiles evaluated, with 95% confidence intervals:

| Map type | Size | A* | Dijkstra | Saving |
|---|---|---|---|---|
| Open plain | 10 | 75 [72, 77] | 100 [99, 100] | 25% |
| | 20 | 279.5 [271, 290] | 399 [399, 400] | 30% |
| | 50 | 1,689 [1,659, 1,716] | 2,499 [2,499, 2,500] | 32% |
| Random boulders | 10 | 57 [54, 61] | 72 [69, 74] | 21% |
| | 20 | 228 [214, 245] | 289.5 [286, 294] | 21% |
| | 50 | 1,612 [1,531, 1,675] | 1,855.5 [1,847, 1,863] | 13% |
| Maze | 10 | 30.5 [27, 34] | 36.5 [34, 41] | 16% |
| | 20 | 140 [122, 147] | 170 [160, 180] | 18% |
| | 50 | 1,007.5 [955, 1,045] | 1,227.5 [1,198, 1,246] | 18% |
| Dune field | 10 | 63.5 [61, 66] | 92 [91, 93] | 31% |
| | 20 | 213.5 [199, 228] | 376 [375, 378] | 43% |
| | 50 | 1,750 [1,564, 1,891] | 2,338 [2,318, 2,352] | 25% |

A* evaluated fewer tiles in every condition (adjusted p < 0.001, effect size -1.00).

**Conclusion.** On these maps A* saved 13% to 43% of the search effort, at the same route cost. The
saving did not grow consistently with size: it rose on open plains but fell on random boulders. The
start and goal are in opposite corners, which leaves A* few tiles to skip. Other positions could give
a different answer.

## Example study: boulder density

**Question.** How does boulder density affect how much search effort A* saves over Dijkstra?

**Design.** 100 random boulder maps for each of 3 sizes and 4 densities. Metric: `evaluated`. Timing
off.

```sh
npm run benchmark -- --seed density --algorithms astar,dijkstra --maps random --sizes 20,50,100 --boulders 0,10,20,30 --count 100 --repeats 0
```

**Results.** Median saving per map (`median_difference_pct`, without its minus sign):

| Size | 0% boulders | 10% | 20% | 30% |
|---|---|---|---|---|
| 20 | 40% | 28% | 19% | 18% |
| 50 | 43% | 25% | 15% | 13% |
| 100 | 36% | 22% | 10% | 7% |

Both algorithms always found routes of the same cost. A* evaluated fewer tiles in every condition
(adjusted p < 0.001). A separate Wilcoxon test on the savings of maps with the same index found a
drop from 0% to 10% and from 10% to 20% at every size (p < 0.01, not corrected). From 20% to 30%, the
drop was clear only at size 100 (p < 0.001).

**Conclusion.** The more boulders, the less A* saves, and the drop is steepest at low densities. A
likely reason is that boulders force detours, which the Manhattan distance ignores, so it guides A*
less well. This study does not test that explanation.

**Limits.** Half of the maps at 30% were discarded as unsolvable. Savings also vary a lot between
maps: on 50x50 maps without boulders, from 7% to 79%.

## Extending

Changes in `engine/` need a rebuild, which the README explains.

- **Algorithm:** add it to `Algorithm` in `engine/src/search.rs` with its priority, to `ALGORITHMS` in
  `js/core/pathfinding.js` in the same position, its names to `js/research/metrics.js` and
  `js/data/algorithms.js`, and a color to `css/styles.css`.
- **Map type:** add a generator to `engine/src/generator.rs`, its name to
  `js/research/map-generator.js` in the same position, and a label to `js/research/metrics.js`.
- **Metric:** add its field to `createRecord` in `js/research/benchmark.js` and describe it in
  `js/research/metrics.js`.
