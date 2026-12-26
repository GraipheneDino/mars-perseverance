const CONFIDENCE = 0.95;

/** The exact Wilcoxon distribution is used up to this many pairs, if there are no ties. */
const MAX_EXACT_PAIRS = 50;

const sum = (values) => values.reduce((total, value) => total + value, 0);
const sortNumbers = (values) => [...values].sort((a, b) => a - b);

/** Quantile by linear interpolation (type 7, the default of R and NumPy). */
function getQuantile(sorted, probability) {
    const position = (sorted.length - 1) * probability;
    const lower = Math.floor(position);
    const upper = Math.ceil(position);
    return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

/**
 * Distribution-free confidence interval for the median, from binomial order statistics.
 * Its coverage is at least 95%. Null for fewer than 6 values, where no such interval exists.
 */
function getMedianInterval(sorted) {
    const n = sorted.length;
    const maxTail = (1 - CONFIDENCE) / 2;
    let probability = 0.5 ** n;
    let tail = probability;
    let rank = 0; // Number of values to leave out at each end, plus one

    while (tail <= maxTail) {
        rank++;
        probability *= (n - rank + 1) / rank;
        tail += probability;
    }
    return rank === 0 ? null : [sorted[rank - 1], sorted[n - rank]];
}

/** Descriptive statistics. Every field except `n` is null if there are no values. */
export function summarize(values) {
    const n = values.length;
    if (n === 0) {
        return { n, mean: null, sd: null, min: null, q1: null, median: null, q3: null, max: null, ciLow: null, ciHigh: null };
    }
    const sorted = sortNumbers(values);
    const mean = sum(values) / n;
    const interval = getMedianInterval(sorted);
    return {
        n,
        mean,
        sd: n > 1 ? Math.sqrt(sum(values.map((value) => (value - mean) ** 2)) / (n - 1)) : null,
        min: sorted[0],
        q1: getQuantile(sorted, 0.25),
        median: getQuantile(sorted, 0.5),
        q3: getQuantile(sorted, 0.75),
        max: sorted[n - 1],
        ciLow: interval?.[0] ?? null,
        ciHigh: interval?.[1] ?? null
    };
}

/** Complementary error function (Numerical Recipes, relative error below 1.2e-7). */
function erfc(x) {
    const t = 1 / (1 + 0.5 * Math.abs(x));
    const coefficients = [
        -1.26551223, 1.00002368, 0.37409196, 0.09678418, -0.18628806,
        0.27886807, -1.13520398, 1.48851587, -0.82215223, 0.17087277
    ];
    const polynomial = coefficients.reduceRight((total, coefficient) => total * t + coefficient, 0);
    const result = t * Math.exp(-x * x + polynomial);
    return x >= 0 ? result : 2 - result;
}

/** Ranks from 1, with ties sharing their average rank. Also returns the size of each tie. */
function rankValues(values) {
    const order = values.map((_, index) => index).sort((a, b) => values[a] - values[b]);
    const ranks = Array(values.length);
    const ties = [];

    for (let start = 0; start < order.length;) {
        let end = start;
        while (end < order.length && values[order[end]] === values[order[start]]) end++;
        for (let i = start; i < end; i++) ranks[order[i]] = (start + 1 + end) / 2;
        if (end - start > 1) ties.push(end - start);
        start = end;
    }
    return { ranks, ties };
}

/** Two-sided exact p-value: counts the sign patterns with a rank sum this extreme. */
function getExactP(positiveSum, n) {
    const total = (n * (n + 1)) / 2;
    const counts = new Float64Array(total + 1);
    counts[0] = 1;
    for (let rank = 1; rank <= n; rank++) {
        for (let value = total; value >= rank; value--) counts[value] += counts[value - rank];
    }
    const extreme = Math.min(positiveSum, total - positiveSum);
    return Math.min(1, (2 * sum(Array.from(counts.subarray(0, extreme + 1)))) / 2 ** n);
}

/** Two-sided p-value from the normal approximation, corrected for ties and continuity. */
function getApproximateP(positiveSum, n, ties) {
    const mean = (n * (n + 1)) / 4;
    const tieCorrection = sum(ties.map((size) => size ** 3 - size)) / 48;
    const deviation = Math.sqrt((n * (n + 1) * (2 * n + 1)) / 24 - tieCorrection);
    const distance = Math.max(0, Math.abs(positiveSum - mean) - 0.5);
    return Math.min(1, erfc(distance / deviation / Math.SQRT2));
}

/**
 * Wilcoxon signed-rank test for paired samples. Pairs without a difference are dropped.
 *
 * `effect` is the matched-pairs rank-biserial correlation, from -1 (a is always lower)
 * to 1 (a is always higher).
 *
 * @param {[number, number][]} pairs Values of a and b on the same map.
 */
export function testPairs(pairs) {
    // Rounding makes differences that only stem from floating-point error count as equal.
    const differences = pairs.map(([a, b]) => Number((a - b).toPrecision(12))).filter((value) => value !== 0);
    const n = differences.length;
    if (n === 0) return { nPairs: pairs.length, nDifferent: 0, p: pairs.length > 0 ? 1 : null, effect: 0 };

    const { ranks, ties } = rankValues(differences.map(Math.abs));
    const positiveSum = sum(ranks.filter((_, index) => differences[index] > 0));
    const isExact = n <= MAX_EXACT_PAIRS && ties.length === 0;

    return {
        nPairs: pairs.length,
        nDifferent: n,
        p: isExact ? getExactP(positiveSum, n) : getApproximateP(positiveSum, n, ties),
        effect: (4 * positiveSum) / (n * (n + 1)) - 1
    };
}

/** Holm's correction for multiple comparisons. Null p-values stay null. */
export function adjustHolm(pValues) {
    const order = pValues
        .map((p, index) => ({ p, index }))
        .filter(({ p }) => p !== null)
        .sort((a, b) => a.p - b.p);
    const adjusted = pValues.map(() => null);

    let previous = 0;
    order.forEach(({ p, index }, position) => {
        previous = Math.min(1, Math.max(previous, p * (order.length - position)));
        adjusted[index] = previous;
    });
    return adjusted;
}
