import { METRICS } from './metrics.js';
import { adjustHolm, summarize, testPairs } from './statistics.js';

/** @typedef {ReturnType<typeof import('./benchmark.js').runBenchmark>} Run */

/**
 * @typedef {object} Condition Maps that are analyzed together.
 * @property {string} mapType
 * @property {number} size
 * @property {number | null} boulderPct Null for map types without this setting.
 */

/** Metrics that the run measured. Time is missing if timing was off. */
export function getAvailableMetrics(run) {
    return METRICS.filter(({ key }) => key !== 'timeMs' || run.config.timingRepeats > 0);
}

/** @returns {Condition[]} */
export function getConditions(run) {
    const conditions = new Map();
    for (const { mapType, size, boulderPct } of run.records) {
        conditions.set(`${mapType}|${size}|${boulderPct}`, { mapType, size, boulderPct });
    }
    return [...conditions.values()];
}

/** @param {Condition} condition */
export function selectRecords(run, { mapType, size, boulderPct }) {
    return run.records.filter((record) =>
        record.mapType === mapType && record.size === size && record.boulderPct === boulderPct);
}

/** Statistics of one metric per algorithm. Maps that an algorithm failed to solve are left out. */
export function summarizeCondition(run, condition, metricKey) {
    const records = selectRecords(run, condition);
    return run.config.algorithms.map((algorithm) => {
        const own = records.filter((record) => record.algorithm === algorithm);
        const values = own.map((record) => record[metricKey]).filter((value) => value !== null);
        return {
            algorithm,
            nMaps: own.length,
            nSolved: own.filter((record) => record.isSolved).length,
            ...summarize(values)
        };
    });
}

/**
 * Compares every pair of algorithms on the maps that both have a value for. The adjusted
 * p-values account for all pairs of this condition and metric.
 */
export function compareCondition(run, condition, metricKey) {
    const valuesByAlgorithm = new Map(run.config.algorithms.map((algorithm) => [algorithm, new Map()]));
    for (const record of selectRecords(run, condition)) {
        if (record[metricKey] !== null) {
            valuesByAlgorithm.get(record.algorithm).set(record.mapIndex, record[metricKey]);
        }
    }

    const comparisons = run.config.algorithms.flatMap((a, index) =>
        run.config.algorithms.slice(index + 1).map((b) => {
            const bValues = valuesByAlgorithm.get(b);
            const pairs = [...valuesByAlgorithm.get(a)]
                .filter(([mapIndex]) => bValues.has(mapIndex))
                .map(([mapIndex, value]) => [value, bValues.get(mapIndex)]);
            const medianDifference = summarize(pairs.map(([x, y]) => x - y)).median;
            // Relative to b, so it is undefined if b is ever zero.
            const medianDifferencePct = pairs.some(([, y]) => y === 0)
                ? null
                : summarize(pairs.map(([x, y]) => ((x - y) / Math.abs(y)) * 100)).median;
            return { a, b, medianDifference, medianDifferencePct, ...testPairs(pairs) };
        }));

    const adjusted = adjustHolm(comparisons.map(({ p }) => p));
    return comparisons.map((comparison, index) => ({ ...comparison, pAdjusted: adjusted[index] }));
}
