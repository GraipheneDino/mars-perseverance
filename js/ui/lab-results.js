import { getAvailableMetrics, getConditions, compareCondition, summarizeCondition } from '../research/analysis.js';
import { EXPORTS } from '../research/export.js';
import { ALGORITHM_LABELS, MAP_TYPE_LABELS, METRICS } from '../research/metrics.js';
import { drawLabeledScatter, drawLineChart, formatNumber } from './charts.js';
import { getElement } from './dom.js';
import { initLabMaps, renderMaps } from './lab-maps.js';

const SIGNIFICANCE_LEVEL = 0.05;

const mapSelect = getElement('lab-map');
const sizeSelect = getElement('lab-size');
const boulderSelect = getElement('lab-boulder-pct');
const metricSelect = getElement('lab-metric');

/** @type {import('../research/analysis.js').Run | null} */
let run = null;

const formatSize = (size) => `${size}×${size}`;
const formatPercent = (percent) => `${percent}%`;
const getMetric = (key) => METRICS.find((metric) => metric.key === key);
const getAxisLabel = ({ label, unit }) => (unit ? `${label} (${unit})` : label);

function formatP(p) {
    if (p === null) return '–';
    return p < 0.001 ? '< 0.001' : p.toFixed(3);
}

/** Fills a select, keeping the current choice if it is still available. */
function setOptions(select, options) {
    const previous = select.value;
    select.replaceChildren(...options.map(({ value, label }) => new Option(label, value)));
    if (options.some(({ value }) => String(value) === previous)) select.value = previous;
}

/** @param {(string | Node)[][]} rows The first cell of each row is its header. */
function renderTable(table, headers, rows) {
    const createRow = (cells, isHeader) => {
        const row = document.createElement('tr');
        cells.forEach((content, index) => {
            const cell = document.createElement(isHeader || index === 0 ? 'th' : 'td');
            if (isHeader || index === 0) cell.scope = isHeader ? 'col' : 'row';
            cell.append(content);
            row.append(cell);
        });
        return row;
    };
    const head = document.createElement('thead');
    head.append(createRow(headers, true));
    const body = document.createElement('tbody');
    body.append(...rows.map((row) => createRow(row, false)));
    table.replaceChildren(head, body);
}

function renderSummary(condition, metric) {
    const format = (value) => formatNumber(value, metric.digits);
    const formatRange = (low, high) => (low === null ? '–' : `${format(low)} – ${format(high)}`);
    const rows = summarizeCondition(run, condition, metric.key).map((row) => [
        ALGORITHM_LABELS[row.algorithm],
        `${row.nSolved} / ${row.nMaps}`,
        format(row.median),
        formatRange(row.ciLow, row.ciHigh),
        formatRange(row.q1, row.q3),
        format(row.mean),
        format(row.sd)
    ]);
    renderTable(getElement('lab-summary'),
        ['Algorithm', 'Maps solved', 'Median', '95% CI of median', 'Middle 50%', 'Mean', 'SD'], rows);
}

function getVerdict({ a, b, effect, pAdjusted }) {
    if (pAdjusted === null) return 'Not enough data';
    if (pAdjusted >= SIGNIFICANCE_LEVEL) return 'No clear difference';
    return `${ALGORITHM_LABELS[effect < 0 ? a : b]} lower`;
}

function renderTests(condition, metric) {
    const rows = compareCondition(run, condition, metric.key).map((row) => [
        `${ALGORITHM_LABELS[row.a]} vs ${ALGORITHM_LABELS[row.b]}`,
        String(row.nPairs),
        formatNumber(row.medianDifference, metric.digits),
        row.medianDifferencePct === null ? '–' : `${formatNumber(row.medianDifferencePct, 1)}%`,
        row.effect.toFixed(2),
        formatP(row.pAdjusted),
        getVerdict(row)
    ]);
    renderTable(getElement('lab-tests'),
        ['Comparison', 'Maps', 'Median difference', 'In percent', 'Effect size', 'Adjusted p', 'Result'], rows);
    getElement('lab-tests-section').hidden = rows.length === 0;
}

/**
 * Draws the median of a metric against one property of the condition, with the others fixed.
 *
 * @param {HTMLElement} container
 * @param {import('../research/analysis.js').Condition[]} conditions
 * @param {'size' | 'boulderPct'} key
 */
function renderTrend(container, conditions, key, metric, { title, xLabel, formatX }) {
    const medians = conditions.map((condition) => summarizeCondition(run, condition, metric.key));
    drawLineChart(container, {
        title,
        series: run.config.algorithms.map((algorithm, index) => ({
            id: algorithm,
            name: ALGORITHM_LABELS[algorithm],
            points: conditions
                .map((condition, i) => ({ x: condition[key], y: medians[i][index].median }))
                .filter(({ y }) => y !== null)
        })),
        xLabel,
        yLabel: `Median ${getAxisLabel(metric).toLowerCase()}`,
        isLog: metric.isLog,
        formatX,
        formatY: (value) => `${formatNumber(value, metric.digits)} ${metric.unit}`.trim()
    });
}

function renderScaling({ mapType, boulderPct }, metric) {
    const conditions = getConditions(run).filter((other) => other.mapType === mapType && other.boulderPct === boulderPct);
    const container = getElement('lab-scaling');
    getElement('lab-scaling-title').textContent = `${metric.label} by map size`;

    if (conditions.length < 2) {
        container.textContent = 'Run at least two map sizes to see how the algorithms scale.';
        return;
    }
    renderTrend(container, conditions, 'size', metric, {
        title: `Median ${metric.label.toLowerCase()} by map size`,
        xLabel: 'Map size (tiles per side)',
        formatX: formatSize
    });
}

function renderDensity({ mapType, size }, metric) {
    const conditions = getConditions(run).filter((other) => other.mapType === mapType && other.size === size);
    const section = getElement('lab-density-section');
    section.hidden = conditions.length < 2;
    if (section.hidden) return;

    getElement('lab-density-title').textContent = `${metric.label} by boulder density, ${formatSize(size)}`;
    renderTrend(getElement('lab-density'), conditions, 'boulderPct', metric, {
        title: `Median ${metric.label.toLowerCase()} by boulder density`,
        xLabel: 'Boulders (% of tiles)',
        formatX: formatPercent
    });
}

function renderTradeOff(condition) {
    const effort = summarizeCondition(run, condition, 'evaluated');
    const quality = summarizeCondition(run, condition, 'excessPct');
    const points = run.config.algorithms
        .map((algorithm, i) => ({ name: ALGORITHM_LABELS[algorithm], x: effort[i].median, y: quality[i].median }))
        .filter(({ x, y }) => x !== null && y !== null);
    drawLabeledScatter(getElement('lab-tradeoff'), {
        title: 'Route quality against search effort',
        points,
        xLabel: 'Median tiles evaluated',
        yLabel: 'Median cost above optimal (%)',
        formatX: (value) => formatNumber(value),
        formatY: (value) => `${formatNumber(value, 1)}%`
    });
}

/** Offers only the sizes and densities that the run has for the chosen map type. */
function readCondition() {
    const mapType = mapSelect.value;
    const conditions = getConditions(run).filter((condition) => condition.mapType === mapType);
    const getChoices = (key) => [...new Set(conditions.map((condition) => condition[key]))];

    setOptions(sizeSelect, getChoices('size').map((size) => ({ value: size, label: formatSize(size) })));
    const boulderPcts = getChoices('boulderPct').filter((percent) => percent !== null);
    getElement('lab-boulder-field').hidden = boulderPcts.length === 0;
    if (boulderPcts.length > 0) {
        setOptions(boulderSelect, boulderPcts.map((percent) => ({ value: percent, label: formatPercent(percent) })));
    }
    return {
        mapType,
        size: Number(sizeSelect.value),
        boulderPct: boulderPcts.length > 0 ? Number(boulderSelect.value) : null
    };
}

function render() {
    const condition = readCondition();
    const { mapType, size, boulderPct } = condition;
    const metric = getMetric(metricSelect.value);
    const density = boulderPct === null ? '' : ` with ${formatPercent(boulderPct)} boulders`;
    getElement('lab-condition').textContent =
        `${metric.label}, ${MAP_TYPE_LABELS[mapType]}, ${formatSize(size)}${density}. Lower is better.`;

    renderSummary(condition, metric);
    renderDensity(condition, metric);
    renderScaling(condition, metric);
    renderTradeOff(condition);
    renderMaps(run, condition, metric);
    renderTests(condition, metric);
}

function download(name, content) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([content]));
    link.download = `benchmark-${run.id.slice(0, 19).replaceAll(':', '-')}-${name}`;
    link.click();
    // The browser needs the URL until the download has started.
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

export function showRun(newRun) {
    run = newRun;
    const { config, records, durationMs } = run;
    getElement('lab-run-info').textContent =
        `Seed ${config.seed} · ${records.length.toLocaleString('en-US')} records · ${(durationMs / 1000).toFixed(1)} s · ${new Date(run.id).toLocaleString()}`;
    setOptions(mapSelect, config.mapTypes.map((type) => ({ value: type, label: MAP_TYPE_LABELS[type] })));
    setOptions(metricSelect, getAvailableMetrics(run).map((metric) => ({ value: metric.key, label: getAxisLabel(metric) })));

    getElement('lab-empty').hidden = true;
    getElement('lab-results').hidden = false;
    render();
}

export function hideRun() {
    run = null;
    getElement('lab-empty').hidden = false;
    getElement('lab-results').hidden = true;
}

/** Id of the run on display, or null. */
export function getShownRunId() {
    return run?.id ?? null;
}

export function initLabResults() {
    [mapSelect, sizeSelect, boulderSelect, metricSelect].forEach((select) => select.addEventListener('change', render));
    initLabMaps(download);
    getElement('lab-exports').addEventListener('click', ({ target }) => {
        const name = target.closest('button')?.dataset.export;
        if (name) download(name, EXPORTS[name](run));
    });
    window.addEventListener('resize', () => {
        // Charts are drawn for a fixed width. Skip while the view is hidden and has none.
        if (run && getElement('lab-results').clientWidth > 0) render();
    });
}
