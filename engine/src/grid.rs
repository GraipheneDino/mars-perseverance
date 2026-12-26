//! The map that searches run on.

pub const CRUST: u16 = 1;
pub const CRATER: u16 = 3;
pub const SAND: u16 = 5;
/// Impassable.
pub const BOULDER: u16 = 999;

/// Tile costs, row by row. Tiles are numbered in the same order.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Grid {
    pub cols: u32,
    pub costs: Vec<u16>,
}

impl Grid {
    #[must_use]
    pub fn new(cols: u32, costs: Vec<u16>) -> Self {
        Self { cols, costs }
    }

    /// Cost of driving along a path. The starting tile is free.
    #[must_use]
    pub fn path_cost(&self, path: &[u32]) -> i32 {
        path.iter()
            .skip(1)
            .map(|&tile| i32::from(self.costs[tile as usize]))
            .sum()
    }
}
