//! Graph search. All algorithms share one loop and differ only in their frontier.

use std::cmp::Reverse;
use std::collections::{BinaryHeap, VecDeque};

use crate::grid::{BOULDER, Grid};
use crate::random::Random;

const UNDISCOVERED: u32 = u32::MAX;
const NO_PARENT: u32 = u32::MAX;

/// The discriminants match the order of `ALGORITHMS` in `js/core/pathfinding.js`.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Algorithm {
    AStar,
    Dijkstra,
    Greedy,
    Bfs,
    Dfs,
    Random,
}

impl Algorithm {
    pub const ALL: [Self; 6] = [
        Self::AStar,
        Self::Dijkstra,
        Self::Greedy,
        Self::Bfs,
        Self::Dfs,
        Self::Random,
    ];

    #[must_use]
    pub fn from_index(index: u32) -> Option<Self> {
        Self::ALL.get(index as usize).copied()
    }
}

/// Machine-independent measures of the work done. `js/core/pathfinding.js` describes the fields.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Metrics {
    pub evaluated: u32,
    pub generated: u32,
    pub peak_frontier: u32,
    pub peak_memory: u32,
}

/// Tiles waiting to be expanded.
trait Frontier {
    /// Whether a tile is updated when a cheaper way to it is found.
    const UPDATES_TILES: bool;

    fn clear(&mut self);
    fn len(&self) -> usize;
    fn push(&mut self, tile: u32, cost: u32, heuristic: u32);
    fn pop(&mut self) -> Option<u32>;
}

/// Decides which tile a [`PriorityFrontier`] expands next: the one with the lowest value.
trait Priority {
    fn get(&mut self, cost: u32, heuristic: u32) -> u32;
}

struct ByEstimatedTotal;
struct ByCost;
struct ByDistance;
struct ByChance<'a>(&'a mut Random);

impl Priority for ByEstimatedTotal {
    fn get(&mut self, cost: u32, heuristic: u32) -> u32 {
        cost + heuristic
    }
}

impl Priority for ByCost {
    fn get(&mut self, cost: u32, _heuristic: u32) -> u32 {
        cost
    }
}

impl Priority for ByDistance {
    fn get(&mut self, _cost: u32, heuristic: u32) -> u32 {
        heuristic
    }
}

impl Priority for ByChance<'_> {
    fn get(&mut self, _cost: u32, _heuristic: u32) -> u32 {
        self.0.next_u32()
    }
}

/// Min-heap. Each key holds the priority in its upper half and the insertion number in its
/// lower half, so one comparison sorts by priority and then first in, first out.
type Heap = BinaryHeap<Reverse<(u64, u32)>>;

struct PriorityFrontier<'a, P> {
    heap: &'a mut Heap,
    insertions: u32,
    priority: P,
}

impl<P: Priority> Frontier for PriorityFrontier<'_, P> {
    const UPDATES_TILES: bool = true;

    fn clear(&mut self) {
        self.heap.clear();
        self.insertions = 0;
    }

    fn len(&self) -> usize {
        self.heap.len()
    }

    fn push(&mut self, tile: u32, cost: u32, heuristic: u32) {
        let priority = self.priority.get(cost, heuristic);
        self.heap.push(Reverse((
            (u64::from(priority) << 32) | u64::from(self.insertions),
            tile,
        )));
        self.insertions += 1;
    }

    fn pop(&mut self) -> Option<u32> {
        self.heap.pop().map(|Reverse((_, tile))| tile)
    }
}

/// First in, first out.
impl Frontier for VecDeque<u32> {
    const UPDATES_TILES: bool = false;

    fn clear(&mut self) {
        self.clear();
    }

    fn len(&self) -> usize {
        self.len()
    }

    fn push(&mut self, tile: u32, _cost: u32, _heuristic: u32) {
        self.push_back(tile);
    }

    fn pop(&mut self) -> Option<u32> {
        self.pop_front()
    }
}

/// Last in, first out.
impl Frontier for Vec<u32> {
    const UPDATES_TILES: bool = false;

    fn clear(&mut self) {
        self.clear();
    }

    fn len(&self) -> usize {
        self.len()
    }

    fn push(&mut self, tile: u32, _cost: u32, _heuristic: u32) {
        self.push(tile);
    }

    fn pop(&mut self) -> Option<u32> {
        self.pop()
    }
}

/// What a search records about each tile.
#[derive(Default)]
struct Tiles {
    costs: Vec<u32>,
    parents: Vec<u32>,
    expanded: Vec<bool>,
}

impl Tiles {
    fn reset(&mut self, count: usize) {
        self.costs.clear();
        self.costs.resize(count, UNDISCOVERED);
        self.parents.clear();
        self.parents.resize(count, NO_PARENT);
        self.expanded.clear();
        self.expanded.resize(count, false);
    }
}

/// Runs searches and holds the result of the latest one. Reusing it avoids allocating memory.
#[derive(Default)]
pub struct Searcher {
    tiles: Tiles,
    /// Expanded tiles in order, including the start and the end.
    order: Vec<u32>,
    heap: Heap,
    queue: VecDeque<u32>,
    stack: Vec<u32>,
}

impl Searcher {
    /// Searches for a path. Only [`Algorithm::Random`] uses `random`.
    pub fn search(
        &mut self,
        grid: &Grid,
        start: u32,
        end: u32,
        algorithm: Algorithm,
        random: &mut Random,
    ) -> Metrics {
        let Self {
            tiles,
            order,
            heap,
            queue,
            stack,
        } = self;
        tiles.reset(grid.costs.len());
        order.clear();
        let mut run = Run {
            grid,
            end,
            tiles,
            order,
        };

        match algorithm {
            Algorithm::AStar => run.search_by_priority(start, heap, ByEstimatedTotal),
            Algorithm::Dijkstra => run.search_by_priority(start, heap, ByCost),
            Algorithm::Greedy => run.search_by_priority(start, heap, ByDistance),
            Algorithm::Random => run.search_by_priority(start, heap, ByChance(random)),
            Algorithm::Bfs => run.search(start, queue),
            Algorithm::Dfs => run.search(start, stack),
        }
    }

    #[must_use]
    pub fn has_reached(&self, tile: u32) -> bool {
        self.tiles.expanded[tile as usize]
    }

    /// Expanded tiles in order, without the start and the end.
    pub fn visited_between(&self, start: u32, end: u32) -> impl Iterator<Item = u32> {
        self.order
            .iter()
            .copied()
            .filter(move |&tile| tile != start && tile != end)
    }

    /// Path from the start to a tile that was reached.
    #[must_use]
    pub fn path_to(&self, end: u32) -> Vec<u32> {
        let get_parent = |&tile: &u32| {
            Some(self.tiles.parents[tile as usize]).filter(|&parent| parent != NO_PARENT)
        };
        let mut path: Vec<u32> = std::iter::successors(Some(end), get_parent).collect();
        path.reverse();
        path
    }
}

/// The state of one search.
struct Run<'a> {
    grid: &'a Grid,
    end: u32,
    tiles: &'a mut Tiles,
    order: &'a mut Vec<u32>,
}

impl Run<'_> {
    fn search_by_priority(
        &mut self,
        start: u32,
        heap: &mut Heap,
        priority: impl Priority,
    ) -> Metrics {
        self.search(
            start,
            &mut PriorityFrontier {
                heap,
                insertions: 0,
                priority,
            },
        )
    }

    fn search<F: Frontier>(&mut self, start: u32, frontier: &mut F) -> Metrics {
        let cols = self.grid.cols;
        let count = self.grid.costs.len() as u32;
        let (end_row, end_col) = (self.end / cols, self.end % cols);
        let mut metrics = Metrics::default();
        let mut discovered = 1;

        frontier.clear();
        // Manhattan distance never overestimates, because no tile costs less than 1.
        let get_heuristic = |row: u32, col: u32| row.abs_diff(end_row) + col.abs_diff(end_col);
        self.tiles.costs[start as usize] = 0;
        frontier.push(start, 0, get_heuristic(start / cols, start % cols));
        metrics.generated = 1;

        loop {
            let waiting = frontier.len() as u32;
            metrics.peak_frontier = metrics.peak_frontier.max(waiting);
            if waiting > 0 {
                metrics.peak_memory = metrics.peak_memory.max(waiting + discovered);
            }

            let Some(current) = frontier.pop() else { break };
            if std::mem::replace(&mut self.tiles.expanded[current as usize], true) {
                continue;
            }
            self.order.push(current);
            if current == self.end {
                break;
            }

            let (row, col) = (current / cols, current % cols);
            let cost_here = self.tiles.costs[current as usize];
            let mut try_move = |tile: u32, row: u32, col: u32| {
                let tile_cost = self.grid.costs[tile as usize];
                if tile_cost == BOULDER {
                    return;
                }
                let cost = cost_here + u32::from(tile_cost);
                let known_cost = &mut self.tiles.costs[tile as usize];
                let is_new = *known_cost == UNDISCOVERED;
                let is_improvement = F::UPDATES_TILES && cost < *known_cost;
                if !(is_new || is_improvement) {
                    return;
                }
                *known_cost = cost;
                self.tiles.parents[tile as usize] = current;
                discovered += u32::from(is_new);
                metrics.generated += 1;
                frontier.push(tile, cost, get_heuristic(row, col));
            };

            // The order of moves decides ties, so changing it changes results.
            if row > 0 {
                try_move(current - cols, row - 1, col);
            }
            if current + cols < count {
                try_move(current + cols, row + 1, col);
            }
            if col > 0 {
                try_move(current - 1, row, col - 1);
            }
            if col + 1 < cols {
                try_move(current + 1, row, col + 1);
            }
        }

        metrics.evaluated = self.order.len() as u32;
        metrics
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::grid::{CRUST, SAND};

    fn open_grid(size: u32) -> Grid {
        Grid::new(size, vec![CRUST; (size * size) as usize])
    }

    fn find(
        grid: &Grid,
        start: u32,
        end: u32,
        algorithm: Algorithm,
    ) -> (Option<Vec<u32>>, Metrics) {
        let mut searcher = Searcher::default();
        let metrics = searcher.search(grid, start, end, algorithm, &mut Random::new(1));
        (
            searcher.has_reached(end).then(|| searcher.path_to(end)),
            metrics,
        )
    }

    #[test]
    fn every_algorithm_finds_a_connected_path() {
        let mut grid = open_grid(10);
        (0..9).for_each(|row| grid.costs[row * 10 + 5] = BOULDER);

        for algorithm in Algorithm::ALL {
            let path = find(&grid, 0, 9, algorithm)
                .0
                .expect("the end is reachable");
            assert_eq!((path[0], path[path.len() - 1]), (0, 9), "{algorithm:?}");
            for step in path.windows(2) {
                let distance =
                    (step[0] / 10).abs_diff(step[1] / 10) + (step[0] % 10).abs_diff(step[1] % 10);
                assert_eq!(distance, 1, "{algorithm:?}");
            }
            assert!(
                path.iter()
                    .all(|&tile| grid.costs[tile as usize] != BOULDER)
            );
        }
    }

    #[test]
    fn every_algorithm_reports_an_unreachable_end() {
        let mut grid = open_grid(10);
        (0..10).for_each(|row| grid.costs[row * 10 + 5] = BOULDER);
        for algorithm in Algorithm::ALL {
            assert_eq!(find(&grid, 0, 9, algorithm).0, None, "{algorithm:?}");
        }
    }

    #[test]
    fn cost_aware_algorithms_avoid_sand() {
        let mut grid = open_grid(10);
        grid.costs[1..4].fill(SAND);
        let cost = |algorithm| grid.path_cost(&find(&grid, 0, 4, algorithm).0.expect("reachable"));
        assert_eq!(
            (
                cost(Algorithm::AStar),
                cost(Algorithm::Dijkstra),
                cost(Algorithm::Bfs)
            ),
            (6, 6, 16)
        );
    }

    #[test]
    fn a_star_evaluates_fewer_tiles_than_dijkstra() {
        let grid = open_grid(10);
        let evaluated = |algorithm| find(&grid, 52, 57, algorithm).1.evaluated;
        assert!(evaluated(Algorithm::AStar) < evaluated(Algorithm::Dijkstra));
    }

    #[test]
    fn a_searcher_can_be_reused_for_another_size() {
        let mut searcher = Searcher::default();
        let mut random = Random::new(1);
        searcher.search(&open_grid(20), 0, 399, Algorithm::Dfs, &mut random);
        let metrics = searcher.search(&open_grid(5), 0, 24, Algorithm::AStar, &mut random);
        assert_eq!(metrics, find(&open_grid(5), 0, 24, Algorithm::AStar).1);
        assert_eq!(searcher.path_to(24).len(), 9);
    }
}
