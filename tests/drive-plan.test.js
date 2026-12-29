import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getRoutePoint, planDrive } from '../js/scene/drive-plan.js';

const ZIGZAG = [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2], [2, 1], [3, 1], [3, 0]].map(([r, c]) => ({ r, c }));

test('a drive starts and ends at rest, never goes back, and takes at most 6 seconds', () => {
    for (const length of [1, 2, 3, 18, 99]) {
        const { duration, getProgress } = planDrive(length);
        assert.ok(duration <= 360.001, `${length} steps take ${duration}`);
        assert.equal(getProgress(0), 0);
        assert.equal(getProgress(duration), length);
        assert.equal(getProgress(duration + 5), length);

        const steps = Array.from({ length: 200 }, (_, i) => (
            getProgress((i + 1) / 200 * duration) - getProgress(i / 200 * duration)
        ));
        assert.ok(steps.every((step) => step >= 0));
        const fastest = Math.max(...steps);
        assert.ok(steps[0] < fastest / 5 && steps.at(-1) < fastest / 5);
    }
});

test('the rover stays on the tiles of a zigzag route and moves without jumps', () => {
    const last = ZIGZAG.length - 1;
    const start = getRoutePoint(ZIGZAG, 0);
    const end = getRoutePoint(ZIGZAG, last);
    assert.deepEqual([start.r, start.c, end.r, end.c], [0, 0, 3, 0]);

    let previous = start;
    for (let progress = 0; progress <= last; progress += 0.01) {
        const point = getRoutePoint(ZIGZAG, progress);
        const isOnRoute = ZIGZAG.some(({ r, c }) => Math.abs(point.r - r) <= 0.5001 && Math.abs(point.c - c) <= 0.5001);
        assert.ok(isOnRoute, `left the route at ${progress}`);
        assert.ok(Math.hypot(point.r - previous.r, point.c - previous.c) < 0.011);
        const turn = Math.hypot(point.direction.r - previous.direction.r, point.direction.c - previous.direction.c);
        assert.ok(turn < 0.02, `sudden turn at ${progress}`);
        previous = point;
    }
});
