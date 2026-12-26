/** @typedef {() => number} Random Returns a number in [0, 1), like Math.random. */

/**
 * Seeded random number generator (mulberry32). The same seed gives the same sequence in every
 * browser and in Node.
 *
 * @param {number} seed Unsigned 32-bit integer.
 * @returns {Random}
 */
export function createRandom(seed) {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let value = state;
        value = Math.imul(value ^ (value >>> 15), value | 1);
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
}

/** An unpredictable seed. */
export function createRandomSeed() {
    return Math.floor(Math.random() * 2 ** 32);
}

/** Combines any values into a seed (FNV-1a hash). */
export function deriveSeed(...parts) {
    let hash = 0x811c9dc5;
    for (const character of parts.join('|')) {
        hash = Math.imul(hash ^ character.codePointAt(0), 0x01000193);
    }
    return hash >>> 0;
}

/** Returns a shuffled copy (Fisher-Yates). */
export function shuffle(items, random) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
}
