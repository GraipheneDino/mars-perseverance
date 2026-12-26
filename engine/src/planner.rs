//! Plans routes through levels with a mandatory stop and optional batteries.

use crate::grid::{BOULDER, Grid};
use crate::random::Random;
use crate::search::{Algorithm, Metrics, Searcher};

/// Battery drain refunded by each battery collected. Also in `js/config.js`.
const BATTERY_BONUS: i32 = 10;

pub struct Level<'a> {
    pub grid: &'a Grid,
    pub start: u32,
    pub end: u32,
    pub waypoint: Option<u32>,
    pub batteries: &'a [u32],
}

#[derive(Debug, PartialEq, Eq)]
pub struct Route {
    pub cost: i32,
    pub path: Vec<u32>,
    pub visited: Vec<u32>,
}

/// Tries every subset of batteries, in every order together with the waypoint, and keeps the
/// cheapest complete route. The metrics cover every combination: `evaluated` and `generated`
/// are totals, the peaks are of the largest search.
pub fn plan(
    searcher: &mut Searcher,
    level: &Level,
    algorithm: Algorithm,
    random: &mut Random,
) -> (Option<Route>, Metrics) {
    let mut planner = Planner {
        level,
        algorithm,
        searcher,
        random,
        open_grid: level.grid.clone(),
        metrics: Metrics::default(),
        best: None,
    };

    for subset in 0..1_u32 << level.batteries.len() {
        let batteries = level.batteries.iter().enumerate();
        let chosen = batteries
            .filter(|(index, _)| subset >> index & 1 == 1)
            .map(|(_, &tile)| tile);
        let stops: Vec<u32> = level.waypoint.into_iter().chain(chosen).collect();
        planner.try_orders(&mut vec![level.start], &stops);
    }

    if let Some(route) = &mut planner.best {
        remove_duplicates(&mut route.visited, level.grid.costs.len());
    }
    (planner.best, planner.metrics)
}

/// Keeps the first occurrence of each tile.
fn remove_duplicates(tiles: &mut Vec<u32>, tile_count: usize) {
    let mut is_seen = vec![false; tile_count];
    tiles.retain(|&tile| !std::mem::replace(&mut is_seen[tile as usize], true));
}

struct Planner<'a> {
    level: &'a Level<'a>,
    algorithm: Algorithm,
    searcher: &'a mut Searcher,
    random: &'a mut Random,
    /// The level's grid, with boulders on the tiles that a route has already used.
    open_grid: Grid,
    metrics: Metrics,
    best: Option<Route>,
}

impl Planner<'_> {
    /// Tries every order of the remaining stops.
    fn try_orders(&mut self, stops: &mut Vec<u32>, remaining: &[u32]) {
        if remaining.is_empty() {
            stops.push(self.level.end);
            self.try_stops(stops);
            stops.pop();
            return;
        }
        for (index, &stop) in remaining.iter().enumerate() {
            let rest = [&remaining[..index], &remaining[index + 1..]].concat();
            stops.push(stop);
            self.try_orders(stops, &rest);
            stops.pop();
        }
    }

    fn try_stops(&mut self, stops: &[u32]) {
        let route = self.connect(stops);
        self.open_grid.costs.copy_from_slice(&self.level.grid.costs);

        if let Some(route) = route
            && self.best.as_ref().is_none_or(|best| route.cost < best.cost)
        {
            self.best = Some(route);
        }
    }

    /// Chains one search per pair of stops. Tiles used by earlier legs are closed to later ones,
    /// so the route never crosses itself. Returns `None` if a leg is unreachable.
    fn connect(&mut self, stops: &[u32]) -> Option<Route> {
        let mut path = vec![self.level.start];
        let mut visited = Vec::new();

        for leg in stops.windows(2) {
            let (start, end) = (leg[0], leg[1]);
            let metrics =
                self.searcher
                    .search(&self.open_grid, start, end, self.algorithm, self.random);
            self.add_metrics(metrics);
            if !self.searcher.has_reached(end) {
                return None;
            }

            let leg_path = self.searcher.path_to(end);
            for &tile in &leg_path[..leg_path.len() - 1] {
                self.open_grid.costs[tile as usize] = BOULDER;
            }
            path.extend_from_slice(&leg_path[1..]);
            visited.extend(self.searcher.visited_between(start, end));
        }

        Some(Route {
            cost: self.get_cost(&path),
            path,
            visited,
        })
    }

    fn add_metrics(&mut self, leg: Metrics) {
        self.metrics.evaluated += leg.evaluated;
        self.metrics.generated += leg.generated;
        self.metrics.peak_frontier = self.metrics.peak_frontier.max(leg.peak_frontier);
        self.metrics.peak_memory = self.metrics.peak_memory.max(leg.peak_memory);
    }

    fn get_cost(&self, path: &[u32]) -> i32 {
        let collected = self
            .level
            .batteries
            .iter()
            .filter(|battery| path.contains(battery));
        self.level.grid.path_cost(path) - collected.map(|_| BATTERY_BONUS).sum::<i32>()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::grid::CRUST;

    fn plan_on(grid: &Grid, waypoint: Option<u32>, batteries: &[u32]) -> Option<Route> {
        let level = Level {
            grid,
            start: 0,
            end: 4,
            waypoint,
            batteries,
        };
        plan(
            &mut Searcher::default(),
            &level,
            Algorithm::AStar,
            &mut Random::new(1),
        )
        .0
    }

    fn open_grid() -> Grid {
        Grid::new(5, vec![CRUST; 25])
    }

    #[test]
    fn visits_the_waypoint_without_crossing_itself() {
        let mut route = plan_on(&open_grid(), Some(22), &[]).expect("a route exists");
        assert!(route.path.contains(&22));
        assert_eq!(route.cost, 12);
        let length = route.path.len();
        remove_duplicates(&mut route.path, 25);
        assert_eq!(route.path.len(), length);
    }

    #[test]
    fn collects_batteries_only_when_they_pay_off() {
        let near = plan_on(&open_grid(), None, &[12]).expect("a route exists");
        assert_eq!(near.cost, 8 - BATTERY_BONUS);

        let mut grid = open_grid();
        grid.costs[10..].fill(crate::grid::SAND);
        let far = plan_on(&grid, None, &[22]).expect("a route exists");
        assert_eq!((far.cost, far.path.contains(&22)), (4, false));
    }

    #[test]
    fn reports_a_level_without_a_route() {
        let mut grid = open_grid();
        (0..5).for_each(|row| grid.costs[row * 5 + 2] = BOULDER);
        assert_eq!(plan_on(&grid, None, &[]), None);
    }
}
