import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getPermutations, getSubsets, planRoute } from '../js/core/route-planner.js';
import { isSamePosition, toKey } from '../js/core/position.js';
import { LEVELS } from '../js/data/levels.js';

test('getSubsets and getPermutations are exhaustive', () => {
    assert.deepEqual(getSubsets([1, 2]), [[], [1], [2], [1, 2]]);
    assert.equal(getPermutations([1, 2, 3]).length, 6);
    assert.deepEqual(getPermutations([]), [[]]);
});

/** Known A* results per sector. A change here changes the score players need for 100%. */
const EXPECTED_COSTS = [18, 20, 22, 30, 10, 22, 30, 10, 24, 30, 36, 18, 28, 18, 30];

for (const [index, level] of LEVELS.entries()) {
    test(`${level.title}: A* route is valid and has the expected cost`, () => {
        const { path, cost } = planRoute(level, 'astar');

        assert.equal(cost, EXPECTED_COSTS[index]);
        assert.ok(isSamePosition(path[0], level.start));
        assert.ok(isSamePosition(path.at(-1), level.end));
        assert.equal(new Set(path.map(toKey)).size, path.length, 'route crosses itself');
        if (level.waypoint) assert.ok(path.some((node) => isSamePosition(node, level.waypoint)));
    });
}

test('a level without any route costs Infinity', () => {
    const level = structuredClone(LEVELS[0]);
    level.grid[0][1] = 999;
    level.grid[1][0] = 999;
    const { path, cost } = planRoute(level, 'astar');
    assert.equal(cost, Infinity);
    assert.deepEqual(path, []);
});
