//! Seeded random numbers.

/// The mulberry32 generator. It gives the same sequence as `createRandom` in `js/core/random.js`.
pub struct Random {
    state: u32,
}

impl Random {
    #[must_use]
    pub fn new(seed: u32) -> Self {
        Self { state: seed }
    }

    pub fn next_u32(&mut self) -> u32 {
        self.state = self.state.wrapping_add(0x6d2b_79f5);
        let mut value = self.state;
        value = (value ^ (value >> 15)).wrapping_mul(value | 1);
        value ^= value.wrapping_add((value ^ (value >> 7)).wrapping_mul(value | 0x3d));
        value ^ (value >> 14)
    }

    /// A number in `[0, 1)`.
    pub fn next_f64(&mut self) -> f64 {
        f64::from(self.next_u32()) / 4_294_967_296.0
    }

    /// A whole number in `0..limit`.
    #[allow(clippy::cast_sign_loss, clippy::cast_precision_loss)]
    pub fn below(&mut self, limit: usize) -> usize {
        (self.next_f64() * limit as f64) as usize
    }
}
