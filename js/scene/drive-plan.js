/** Durations are in 60ths of a second (see onFrame), distances in tiles. */
export const CRUISE_SPEED = 0.08;
const MAX_DURATION = 360; // Long routes speed up to finish within 6 seconds.
const RAMP_LENGTH = 1.5; // Distance over which the rover accelerates and brakes

/**
 * Plans the timing of a drive with constant acceleration and braking.
 *
 * @param {number} length Number of steps between tiles, at least 1.
 * @returns {{ duration: number, getProgress: (time: number) => number }} Progress goes from 0 to `length`.
 */
export function planDrive(length) {
    const ramp = Math.min(RAMP_LENGTH, length / 2);
    const speed = Math.max(CRUISE_SPEED, (length + 2 * ramp) / MAX_DURATION);
    const rampDuration = (2 * ramp) / speed;
    const duration = length / speed + rampDuration;

    return {
        duration,
        getProgress(time) {
            if (time >= duration) return length;
            if (time < rampDuration) return ramp * (time / rampDuration) ** 2;
            const remaining = duration - time;
            if (remaining < rampDuration) return length - ramp * (remaining / rampDuration) ** 2;
            return ramp + speed * (time - rampDuration);
        }
    };
}

/**
 * Position and direction on a route. The rover crosses each tile on a curve from the middle of one
 * side to the middle of another, so it turns smoothly and never leaves the route's tiles.
 *
 * @param {{ r: number, c: number }[]} route At least 2 adjacent tiles.
 * @param {number} progress From 0, the center of the first tile, to the center of the last one.
 * @returns {{ r: number, c: number, direction: { r: number, c: number } }} The direction has no fixed length.
 */
export function getRoutePoint(route, progress) {
    const index = Math.min(Math.round(progress), route.length - 1);
    const tile = route[index];
    const previous = route[index - 1];
    const next = route[index + 1];
    const offset = progress - index; // From -0.5 to 0.5

    const interpolate = (axis) => {
        const incoming = previous ? tile[axis] - previous[axis] : next[axis] - tile[axis];
        const outgoing = next ? next[axis] - tile[axis] : incoming;
        // A quadratic curve with the tile's center as its control point.
        const t = offset + 0.5;
        return {
            position: tile[axis] - incoming * (1 - t) ** 2 / 2 + outgoing * t ** 2 / 2,
            direction: incoming * (1 - t) + outgoing * t
        };
    };
    const r = interpolate('r');
    const c = interpolate('c');
    return { r: r.position, c: c.position, direction: { r: r.direction, c: c.direction } };
}
