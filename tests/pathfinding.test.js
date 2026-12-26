import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRID_SIZE, TERRAIN } from '../js/config.js';
import { ALGORITHMS, findPath } from '../js/core/pathfinding.js';
import { isAdjacent, isSamePosition } from '../js/core/position.js';

const START = { r: 0, c: 0 };
const END = { r: 0, c: 4 };

function createGrid(overrides = []) {
    const grid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(TERRAIN.CRUST));
    overrides.forEach(([r, c, terrain]) => { grid[r][c] = terrain; });
    return grid;
}

for (const algorithm of ALGORITHMS) {
    test(`${algorithm} finds a connected path around boulders`, () => {
        const grid = createGrid([[0, 2, TERRAIN.BOULDER], [1, 2, TERRAIN.BOULDER]]);
        const { path } = findPath(START, END, grid, algorithm);

        assert.ok(isSamePosition(path[0], START));
        assert.ok(isSamePosition(path.at(-1), END));
        path.slice(1).forEach((node, i) => assert.ok(isAdjacent(node, path[i])));
        assert.ok(path.every(({ r, c }) => grid[r][c] !== TERRAIN.BOULDER));
    });

    test(`${algorithm} reports an unreachable end`, () => {
        const wall = Array.from({ length: GRID_SIZE }, (_, r) => [r, 2, TERRAIN.BOULDER]);
        const { path, cost } = findPath(START, END, createGrid(wall), algorithm);
        assert.deepEqual(path, []);
        assert.equal(cost, Infinity);
    });
}

test('cost-aware algorithms detour around sand, BFS drives through it', () => {
    const grid = createGrid([[0, 1, TERRAIN.SAND], [0, 2, TERRAIN.SAND], [0, 3, TERRAIN.SAND]]);
    assert.equal(findPath(START, END, grid, 'dijkstra').cost, 6);
    assert.equal(findPath(START, END, grid, 'astar').cost, 6);
    assert.equal(findPath(START, END, grid, 'bfs').cost, 16);
});

test('A* evaluates fewer tiles than Dijkstra for the same cost', () => {
    const grid = createGrid();
    const astar = findPath({ r: 5, c: 2 }, { r: 5, c: 7 }, grid, 'astar');
    const dijkstra = findPath({ r: 5, c: 2 }, { r: 5, c: 7 }, grid, 'dijkstra');
    assert.equal(astar.cost, dijkstra.cost);
    assert.ok(astar.evaluated < dijkstra.evaluated);
});

test('grids of any shape work, one after another', () => {
    const wide = [[1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1]];
    assert.equal(findPath({ r: 1, c: 0 }, { r: 0, c: 6 }, wide, 'astar').cost, 7);
    const large = Array.from({ length: 200 }, () => Array(200).fill(TERRAIN.CRUST));
    assert.equal(findPath(START, { r: 199, c: 199 }, large, 'dfs').path.at(-1).c, 199);
    assert.equal(findPath({ r: 1, c: 0 }, { r: 0, c: 6 }, wide, 'astar').cost, 7);
});

test('a seed repeats a random search', () => {
    const search = (seed) => findPath(START, { r: 9, c: 9 }, createGrid(), 'random', { seed });
    assert.deepEqual(search(1), search(1));
    assert.notDeepEqual(search(1), search(2));
});

test('unknown algorithms are rejected', () => {
    assert.throws(() => findPath(START, END, createGrid(), 'teleport'), /Unknown algorithm/);
});
