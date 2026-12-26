/** @typedef {{ r: number, c: number }} Position Row and column on the grid. */

/** Key identifying a tile in a Set or Map. */
export function toKey({ r, c }) {
    return `${r},${c}`;
}

/** Null-safe: a missing position never matches. */
export function isSamePosition(a, b) {
    return Boolean(a && b) && a.r === b.r && a.c === b.c;
}

export function getManhattanDistance(a, b) {
    return Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
}

export function isAdjacent(a, b) {
    return getManhattanDistance(a, b) === 1;
}
