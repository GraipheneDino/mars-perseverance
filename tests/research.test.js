import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { APP_VERSION } from '../js/config.js';
import { compareCondition, getConditions, selectRecords, summarizeCondition } from '../js/research/analysis.js';
import { createProblem, normalizeConfig, runBenchmark } from '../js/research/benchmark.js';
import { createRecordsCsv, createSummaryCsv, createTestsCsv } from '../js/research/export.js';
import { GENERATED_MAP_TYPES, generateMap } from '../js/research/map-generator.js';
import { adjustHolm, summarize, testPairs } from '../js/research/statistics.js';

const CONFIG = {
    seed: 'test',
    algorithms: ['astar', 'dijkstra', 'greedy', 'bfs', 'dfs', 'random'],
    mapTypes: ['open', 'random', 'maze', 'dunes', 'campaign'],
    sizes: [10, 21],
    mapsPerCondition: 8,
    timingRepeats: 0
};
const run = runBenchmark(CONFIG);
const isClose = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} is not ${expected}`);

test('the version in config.js matches package.json', () => {
    const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));
    assert.equal(APP_VERSION, version);
});

/** Of the records in version 1.1.0, the last one with a JavaScript engine. */
const EXPECTED_DIGEST = '0b11519a84377cceae37efe4daf1a35ec14a176b2a6de36577172b1bb9a7ed1f';

test('results have not changed since version 1.1.0', () => {
    const records = run.records.map(({ boulderPct, ...record }) => record); // Added in version 1.3.0.
    const digest = createHash('sha256').update(JSON.stringify(records)).digest('hex');
    assert.equal(digest, EXPECTED_DIGEST, 'Results changed. If that is intended, raise the version and update this digest.');
});

for (const type of GENERATED_MAP_TYPES) {
    test(`${type} maps depend only on the seed`, () => {
        assert.deepEqual(generateMap(type, 15, 7), generateMap(type, 15, 7));
        assert.notDeepEqual(generateMap(type, 15, 7), generateMap(type, 15, 8));
    });
}

test('a run repeats exactly, whatever the order of its options', () => {
    const repeated = runBenchmark({ ...CONFIG, mapTypes: CONFIG.mapTypes.toReversed(), sizes: [21, 10] });
    assert.deepEqual(repeated.records, run.records);
});

test('every algorithm sees every map, and none beats the optimum', () => {
    assert.equal(run.records.length, (4 * 2 * 8 + 15) * 6);
    for (const record of run.records) {
        if (record.mapType !== 'campaign') assert.ok(record.isSolved);
        if (record.isSolved) assert.ok(record.cost >= record.optimalCost, JSON.stringify(record));
        if (['astar', 'dijkstra'].includes(record.algorithm)) assert.equal(record.excessPct, 0);
        assert.ok(record.peakMemory >= record.peakFrontier);
    }
});

test('boulder density is a condition of random maps only', () => {
    const mixed = runBenchmark({ ...CONFIG, mapTypes: ['open', 'random'], sizes: [21], boulderPcts: [35, 0, 25] });
    assert.deepEqual(getConditions(mixed).map(({ mapType, boulderPct }) => [mapType, boulderPct]),
        [['open', null], ['random', 0], ['random', 25], ['random', 35]]);
    const at25 = { mapType: 'random', size: 21, boulderPct: 25 };
    assert.deepEqual(selectRecords(mixed, at25), selectRecords(run, at25));
});

test('a record is enough to recreate its map and result', () => {
    for (const record of run.records) {
        const { cost, metrics } = createProblem(record).solve(record.algorithm);
        assert.equal(cost, record.cost ?? Infinity);
        assert.equal(metrics.evaluated, record.evaluated);
    }
});

test('relative differences compare with the second algorithm', () => {
    const records = [[50, 100], [30, 40], [90, 100]].flatMap(([a, b], mapIndex) => [
        { mapType: 'open', size: 10, boulderPct: null, mapIndex, algorithm: 'astar', evaluated: a },
        { mapType: 'open', size: 10, boulderPct: null, mapIndex, algorithm: 'dijkstra', evaluated: b }
    ]);
    const [comparison] = compareCondition({ config: { algorithms: ['astar', 'dijkstra'] }, records },
        { mapType: 'open', size: 10, boulderPct: null }, 'evaluated');
    assert.equal(comparison.medianDifferencePct, -25);
});

test('BFS always finds the fewest steps', () => {
    const generated = run.records.filter(({ mapType }) => mapType !== 'campaign');
    const bfs = new Map(generated.filter(({ algorithm }) => algorithm === 'bfs').map((r) => [r.mapSeed, r.steps]));
    generated.forEach(({ mapSeed, steps }) => assert.ok(steps >= bfs.get(mapSeed)));
});

test('timing fills the time columns', () => {
    const timed = runBenchmark({ ...CONFIG, mapTypes: ['open'], sizes: [10], mapsPerCondition: 1, timingRepeats: 2 });
    timed.records.forEach(({ timeMs, timeMinMs, timeMaxMs }) => {
        assert.ok(timeMinMs > 0 && timeMinMs <= timeMs && timeMs <= timeMaxMs);
    });
});

test('invalid configs are rejected', () => {
    assert.throws(() => normalizeConfig({ ...CONFIG, algorithms: [] }), /at least one/);
    assert.throws(() => normalizeConfig({ ...CONFIG, algorithms: ['teleport'] }), /Unknown value/);
    assert.throws(() => normalizeConfig({ ...CONFIG, sizes: [2] }), /from 5 to 200/);
    assert.throws(() => normalizeConfig({ ...CONFIG, mapsPerCondition: NaN }), /whole number/);
    assert.throws(() => normalizeConfig({ ...CONFIG, boulderPcts: [40] }), /from 0 to 35/);
    assert.throws(() => normalizeConfig({ ...CONFIG, boulderPcts: [] }), /boulder density/);
});

/** Reference values from SciPy 1.17 (see docs/RESEARCH.md). */
test('statistics match SciPy', () => {
    const a = [125, 115, 130, 140, 141, 115, 140, 125, 140, 135];
    const b = [110, 122, 125, 120, 140, 124, 123, 137, 135, 145];
    isClose(testPairs(a.map((value, i) => [value, b[i]])).p, 0.6100665567);
    const x = [1.83, 0.5, 1.62, 2.48, 1.68, 1.88, 1.55, 3.06, 1.3];
    const y = [0.878, 0.647, 0.598, 2.05, 1.06, 1.29, 1.06, 3.14, 1.29];
    isClose(testPairs(x.map((value, i) => [value, y[i]])).p, 0.0390625);
});

test('median interval uses order statistics', () => {
    const { median, ciLow, ciHigh, q1 } = summarize([9, 1, 8, 2, 7, 3, 6, 4, 5, 10]);
    assert.deepEqual([median, ciLow, ciHigh, q1], [5.5, 2, 9, 3.25]);
    assert.equal(summarize([1, 2, 3, 4, 5]).ciLow, null);
    assert.equal(summarize([]).median, null);
});

test('Holm correction is monotonic and capped', () => {
    const adjusted = adjustHolm([0.01, 0.04, null, 0.03, 0.9]);
    [0.04, 0.09, null, 0.09, 0.9].forEach((expected, i) =>
        (expected === null ? assert.equal(adjusted[i], null) : isClose(adjusted[i], expected)));
});

test('identical algorithms show no difference', () => {
    const comparison = compareCondition(run, { mapType: 'open', size: 10, boulderPct: null }, 'cost').find(({ a, b }) => a === 'astar' && b === 'dijkstra');
    assert.deepEqual([comparison.pAdjusted, comparison.effect, comparison.nDifferent], [1, 0, 0]);
});

test('exports have one header and complete rows', () => {
    const rows = (csv) => csv.trimEnd().split('\r\n').map((line) => line.split(','));
    const conditions = getConditions(run).length;
    const metrics = 7; // Time is off
    const files = [
        [createRecordsCsv(run), run.records.length],
        [createSummaryCsv(run), conditions * metrics * 6],
        [createTestsCsv(run), conditions * metrics * 15]
    ];
    for (const [csv, count] of files) {
        const [header, ...body] = rows(csv);
        assert.equal(body.length, count);
        assert.ok(body.every((row) => row.length === header.length));
        assert.ok(!/NaN|undefined|Infinity/.test(csv));
    }
    assert.equal(summarizeCondition(run, { mapType: 'maze', size: 21, boulderPct: null }, 'cost')[0].nSolved, 8);
});
