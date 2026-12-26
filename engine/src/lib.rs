//! The game's computing engine, compiled to WebAssembly.
//!
//! The functions below are its interface to `js/core/wasm.js`. They exchange data through
//! buffers in this module's memory. A pointer stays valid until the next call of any function.

pub mod generator;
pub mod grid;
pub mod planner;
pub mod random;
pub mod search;

use std::cell::RefCell;

use generator::MapType;
use grid::Grid;
use planner::Level;
use random::Random;
use search::{Algorithm, Metrics, Searcher};

/// Stands for "no tile" in arguments and results.
const NO_TILE: u32 = u32::MAX;

/// A result as JavaScript reads it: ten 32-bit numbers, in this order.
#[repr(C)]
#[derive(Default)]
pub struct Output {
    is_found: u32,
    cost: i32,
    evaluated: u32,
    generated: u32,
    peak_frontier: u32,
    peak_memory: u32,
    path: *const u32,
    path_length: usize,
    visited: *const u32,
    visited_length: usize,
}

#[derive(Default)]
struct Engine {
    grid: Grid,
    batteries: Vec<u32>,
    searcher: Searcher,
    path: Vec<u32>,
    visited: Vec<u32>,
    output: Output,
}

impl Engine {
    fn publish(&mut self, cost: Option<i32>, metrics: Metrics) -> *const Output {
        self.output = Output {
            is_found: u32::from(cost.is_some()),
            cost: cost.unwrap_or_default(),
            evaluated: metrics.evaluated,
            generated: metrics.generated,
            peak_frontier: metrics.peak_frontier,
            peak_memory: metrics.peak_memory,
            path: self.path.as_ptr(),
            path_length: self.path.len(),
            visited: self.visited.as_ptr(),
            visited_length: self.visited.len(),
        };
        &raw const self.output
    }
}

thread_local! {
    static ENGINE: RefCell<Engine> = RefCell::default();
}

fn with_engine<T>(action: impl FnOnce(&mut Engine) -> T) -> T {
    ENGINE.with_borrow_mut(action)
}

fn get_algorithm(index: u32) -> Algorithm {
    Algorithm::from_index(index).expect("JavaScript passes a known algorithm")
}

fn get_map_type(index: u32) -> MapType {
    MapType::from_index(index).expect("JavaScript passes a known map type")
}

/// Resizes the grid and returns the buffer for its costs, row by row.
#[unsafe(no_mangle)]
pub extern "C" fn resize_grid(rows: u32, cols: u32) -> *mut u16 {
    with_engine(|engine| {
        engine.grid.cols = cols;
        engine.grid.costs.resize((rows * cols) as usize, 0);
        engine.grid.costs.as_mut_ptr()
    })
}

/// Returns the buffer for the battery tiles of the next `plan_route`.
#[unsafe(no_mangle)]
pub extern "C" fn resize_batteries(count: u32) -> *mut u32 {
    with_engine(|engine| {
        engine.batteries.resize(count as usize, 0);
        engine.batteries.as_mut_ptr()
    })
}

/// Only searches, without preparing the result. Benchmarks time this function.
#[unsafe(no_mangle)]
pub extern "C" fn run_search(start: u32, end: u32, algorithm: u32, seed: u32) {
    with_engine(|engine| {
        let random = &mut Random::new(seed);
        engine
            .searcher
            .search(&engine.grid, start, end, get_algorithm(algorithm), random);
    });
}

#[unsafe(no_mangle)]
pub extern "C" fn find_path(start: u32, end: u32, algorithm: u32, seed: u32) -> *const Output {
    with_engine(|engine| {
        let random = &mut Random::new(seed);
        let metrics =
            engine
                .searcher
                .search(&engine.grid, start, end, get_algorithm(algorithm), random);
        let is_found = engine.searcher.has_reached(end);

        engine.path = if is_found {
            engine.searcher.path_to(end)
        } else {
            Vec::new()
        };
        engine.visited = engine.searcher.visited_between(start, end).collect();
        let cost = is_found.then(|| engine.grid.path_cost(&engine.path));
        engine.publish(cost, metrics)
    })
}

/// `waypoint` is `NO_TILE` if there is none.
#[unsafe(no_mangle)]
pub extern "C" fn plan_route(
    start: u32,
    end: u32,
    waypoint: u32,
    algorithm: u32,
    seed: u32,
) -> *const Output {
    with_engine(|engine| {
        let level = Level {
            grid: &engine.grid,
            start,
            end,
            waypoint: Some(waypoint).filter(|&tile| tile != NO_TILE),
            batteries: &engine.batteries,
        };
        let random = &mut Random::new(seed);
        let (route, metrics) = planner::plan(
            &mut engine.searcher,
            &level,
            get_algorithm(algorithm),
            random,
        );

        let cost = route.as_ref().map(|route| route.cost);
        (engine.path, engine.visited) = route.map_or_default(|route| (route.path, route.visited));
        engine.publish(cost, metrics)
    })
}

/// Generates a map in the grid buffer, which must have been resized to `size`. The start is
/// tile 0. Returns the end tile, or `NO_TILE` if no solvable map was found.
#[unsafe(no_mangle)]
pub extern "C" fn generate_map(map_type: u32, size: u32, boulder_percent: u32, seed: u32) -> u32 {
    with_engine(|engine| {
        let map_type = get_map_type(map_type);
        let generated =
            generator::generate(&mut engine.searcher, map_type, size, boulder_percent, seed);
        generated.map_or(NO_TILE, |(grid, end)| {
            // Copied, so that the pointer from `resize_grid` stays valid.
            engine.grid.costs.copy_from_slice(&grid.costs);
            end
        })
    })
}
