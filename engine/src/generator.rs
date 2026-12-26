//! Random maps for benchmarks. `docs/RESEARCH.md` describes the types.

use crate::grid::{BOULDER, CRATER, CRUST, Grid, SAND};
use crate::random::Random;
use crate::search::{Algorithm, Searcher};

const MAX_ATTEMPTS: u32 = 1000;

/// Chance of opening an extra wall in a maze, which creates alternative routes.
const MAZE_LOOP_CHANCE: f64 = 0.1;

/// The discriminants match the order of `GENERATED_MAP_TYPES` in `js/research/map-generator.js`.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum MapType {
    Open,
    Random,
    Maze,
    Dunes,
}

impl MapType {
    pub const ALL: [Self; 4] = [Self::Open, Self::Random, Self::Maze, Self::Dunes];

    #[must_use]
    pub fn from_index(index: u32) -> Option<Self> {
        Self::ALL.get(index as usize).copied()
    }

    /// Row and column of the end. A maze has rooms on even rows and columns only.
    fn last_room(self, size: u32) -> u32 {
        if self == Self::Maze {
            (size - 1) & !1
        } else {
            size - 1
        }
    }
}

/// Generates a solvable square map that starts at tile 0. Returns it with its end tile, or
/// `None` if every attempt was unsolvable. Only [`MapType::Random`] uses `boulder_percent`.
pub fn generate(
    searcher: &mut Searcher,
    map_type: MapType,
    size: u32,
    boulder_percent: u32,
    seed: u32,
) -> Option<(Grid, u32)> {
    let mut random = Random::new(seed);
    let last = map_type.last_room(size);
    let end = last * size + last;

    (0..MAX_ATTEMPTS).find_map(|_| {
        let mut grid = match map_type {
            MapType::Open => generate_open(size, &mut random),
            MapType::Random => generate_random(size, boulder_percent, &mut random),
            MapType::Maze => generate_maze(size, &mut random),
            MapType::Dunes => generate_dunes(size, &mut random),
        };
        grid.costs[0] = CRUST;
        grid.costs[end as usize] = CRUST;
        searcher.search(&grid, 0, end, Algorithm::Bfs, &mut random);
        searcher.has_reached(end).then_some((grid, end))
    })
}

/// Picks a terrain from pairs of terrain and probability that add up to 1.
fn pick_terrain(random: &mut Random, distribution: &[(u16, f64)]) -> u16 {
    let mut value = random.next_f64();
    for &(terrain, probability) in distribution {
        if value < probability {
            return terrain;
        }
        value -= probability;
    }
    distribution[0].0
}

fn fill(size: u32, random: &mut Random, distribution: &[(u16, f64)]) -> Grid {
    let costs = (0..size * size)
        .map(|_| pick_terrain(random, distribution))
        .collect();
    Grid::new(size, costs)
}

fn generate_open(size: u32, random: &mut Random) -> Grid {
    fill(size, random, &[(CRUST, 0.85), (CRATER, 0.1), (SAND, 0.05)])
}

/// The other terrains share what the boulders leave, always in the same proportions.
fn generate_random(size: u32, boulder_percent: u32, random: &mut Random) -> Grid {
    let boulders = f64::from(boulder_percent) / 100.0;
    let open = 1.0 - boulders;
    let distribution = [
        (BOULDER, boulders),
        (CRUST, open * 0.6),
        (CRATER, open * 0.2),
        (SAND, open * 0.2),
    ];
    fill(size, random, &distribution)
}

/// Rooms sit on even rows and columns. Depth-first carving connects them all.
fn generate_maze(size: u32, random: &mut Random) -> Grid {
    let mut costs = vec![BOULDER; (size * size) as usize];
    let pick_floor =
        |random: &mut Random| pick_terrain(random, &[(CRUST, 0.7), (CRATER, 0.2), (SAND, 0.1)]);

    costs[0] = CRUST;
    let mut stack = vec![0_u32];
    while let Some(&room) = stack.last() {
        let (row, col) = (room / size, room % size);
        // Each neighbor with the wall in between: up, down, left, right.
        let neighbors = [
            (row >= 2).then(|| (room - size, room - 2 * size)),
            (row + 2 < size).then(|| (room + size, room + 2 * size)),
            (col >= 2).then(|| (room - 1, room - 2)),
            (col + 2 < size).then(|| (room + 1, room + 2)),
        ];
        let unvisited: Vec<(u32, u32)> = neighbors
            .into_iter()
            .flatten()
            .filter(|&(_, next)| costs[next as usize] == BOULDER)
            .collect();
        if unvisited.is_empty() {
            stack.pop();
            continue;
        }
        let (wall, next) = unvisited[random.below(unvisited.len())];
        costs[wall as usize] = pick_floor(random);
        costs[next as usize] = pick_floor(random);
        stack.push(next);
    }

    for row in (0..size).step_by(2) {
        for col in (0..size).step_by(2) {
            let room = row * size + col;
            let walls = [
                (col + 2 < size).then(|| room + 1),
                (row + 2 < size).then(|| room + size),
            ];
            for wall in walls.into_iter().flatten() {
                if costs[wall as usize] == BOULDER && random.next_f64() < MAZE_LOOP_CHANCE {
                    costs[wall as usize] = pick_floor(random);
                }
            }
        }
    }
    Grid::new(size, costs)
}

/// Round dunes with a sand core and a crater rim, on crust with a few boulders.
#[allow(clippy::cast_sign_loss)]
fn generate_dunes(size: u32, random: &mut Random) -> Grid {
    let mut grid = fill(size, random, &[(CRUST, 0.95), (BOULDER, 0.05)]);
    let dune_count = (f64::from(size * size) / 25.0 + 0.5) as u32;
    let max_radius = (f64::from(size) / 10.0).max(2.0);

    for _ in 0..dune_count {
        let center_row = random.below(size as usize) as u32;
        let center_col = random.below(size as usize) as u32;
        let radius = 1.0 + random.next_f64() * (max_radius - 1.0);
        let core_radius = radius * 0.7;
        let reach = radius.ceil() as u32;

        for row in center_row.saturating_sub(reach)..=(center_row + reach).min(size - 1) {
            for col in center_col.saturating_sub(reach)..=(center_col + reach).min(size - 1) {
                let (rows, cols) = (row.abs_diff(center_row), col.abs_diff(center_col));
                let distance = f64::from(rows * rows + cols * cols);
                let tile = &mut grid.costs[(row * size + col) as usize];
                if distance > radius * radius || *tile == BOULDER {
                    continue;
                }
                if distance <= core_radius * core_radius {
                    *tile = SAND;
                } else if *tile != SAND {
                    *tile = CRATER;
                }
            }
        }
    }
    grid
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn maps_depend_only_on_the_seed() {
        for map_type in MapType::ALL {
            let create = |seed| generate(&mut Searcher::default(), map_type, 15, 25, seed);
            assert!(create(7).is_some(), "{map_type:?}");
            assert_eq!(create(7), create(7), "{map_type:?}");
            assert_ne!(create(7), create(8), "{map_type:?}");
        }
    }

    #[test]
    fn every_size_works() {
        for map_type in MapType::ALL {
            for size in 5..40 {
                let (grid, end) = generate(&mut Searcher::default(), map_type, size, 25, size)
                    .unwrap_or_else(|| panic!("no {map_type:?} map of size {size}"));
                assert_eq!(grid.costs.len(), (size * size) as usize);
                assert_eq!(grid.costs[end as usize], CRUST);
            }
        }
    }

    #[test]
    fn boulders_follow_the_requested_share() {
        for percent in [0, 10, 35] {
            let (grid, _) = generate(&mut Searcher::default(), MapType::Random, 100, percent, 1)
                .expect("a solvable map exists");
            let boulders = grid.costs.iter().filter(|&&cost| cost == BOULDER).count();
            // Of 10,000 tiles, so one percentage point is 100 tiles.
            assert!(
                boulders.abs_diff(percent as usize * 100) <= 200,
                "{percent}%: {boulders}"
            );
        }
    }
}
