/** The map viewer of the Benchmark Lab: one map, as every algorithm solved it. */
import { selectRecords } from '../research/analysis.js';
import { createProblem } from '../research/benchmark.js';
import { ALGORITHM_LABELS, MAP_TYPE_LABELS } from '../research/metrics.js';
import { formatNumber } from './charts.js';
import { getElement } from './dom.js';
import { drawFigure, drawMap, getLegend } from './map-drawing.js';

const select = getElement('lab-map-index');
const container = getElement('lab-maps');
const legendElement = getElement('lab-maps-legend');
const saveButton = getElement('btn-lab-figure');

/** Records of the condition on display, by map index. */
let recordsByMap = new Map();
let shownCondition = '';
/** What the save button exports. */
let figure = null;

/** Largest minus smallest value of a metric among the algorithms that solved a map. */
function getSpread(records, metric) {
    const values = records.map((record) => record[metric.key]).filter((value) => value !== null);
    return values.length === 0 ? 0 : Math.max(...values) - Math.min(...values);
}

function getMapName({ mapType, mapIndex }) {
    return `${mapType === 'campaign' ? 'Sector' : 'Map'} ${mapIndex}`;
}

function renderOptions(metric) {
    const maps = [...recordsByMap.values()]
        .map((records) => ({ record: records[0], spread: getSpread(records, metric) }))
        .sort((a, b) => b.spread - a.spread || a.record.mapIndex - b.record.mapIndex);
    select.replaceChildren(...maps.map(({ record, spread }) => new Option(
        `${getMapName(record)} · difference ${formatNumber(spread, metric.digits)} ${metric.unit}`.trim(),
        record.mapIndex)));
}

function createCaption({ isSolved, cost, excessPct, evaluated }) {
    const effort = `${formatNumber(evaluated)} tiles evaluated`;
    if (!isSolved) return `No route, ${effort}`;
    const excess = excessPct > 0 ? ` (+${formatNumber(excessPct, 1)}%)` : '';
    return `Cost ${formatNumber(cost)}${excess}, ${effort}`;
}

function createPanel({ canvas, name, caption }) {
    const panel = document.createElement('figure');
    const text = document.createElement('figcaption');
    const heading = document.createElement('strong');
    heading.textContent = name;
    text.append(heading, document.createElement('br'), caption);
    canvas.className = 'lab-map-canvas';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', `Map solved by ${name}. ${caption}`);
    panel.append(canvas, text);
    return panel;
}

function renderLegend(legend) {
    const items = legend.colors.map(({ label, color }) => {
        const item = document.createElement('span');
        item.className = 'chart-legend-item';
        const swatch = document.createElement('span');
        swatch.className = 'lab-swatch';
        swatch.style.backgroundColor = color;
        item.append(swatch, label);
        return item;
    });
    legendElement.replaceChildren(...items, legend.markers);
}

/**
 * Solves the map again, because runs don't store maps or routes. Returns null if the results
 * differ from the records, which happens if the run comes from an incompatible version.
 */
function solveAgain(records) {
    const problem = createProblem(records[0]);
    const panels = [];
    for (const record of records) {
        const result = problem.solve(record.algorithm);
        const isSame = result.metrics.evaluated === record.evaluated && result.cost === (record.cost ?? Infinity);
        if (!isSame) return null;
        panels.push({
            canvas: drawMap(problem, result),
            name: ALGORITHM_LABELS[record.algorithm],
            caption: createCaption(record)
        });
    }
    return { panels, legend: getLegend(problem) };
}

function renderMap() {
    const records = recordsByMap.get(Number(select.value));
    const solved = solveAgain(records);
    legendElement.hidden = !solved;
    saveButton.hidden = !solved;
    if (!solved) {
        container.textContent = 'This run was made by another version of the app, which this version cannot redraw.';
        return;
    }

    const { mapType, size, boulderPct, mapIndex, mapSeed } = records[0];
    const density = boulderPct === null ? '' : `, ${boulderPct}% boulders`;
    figure = {
        ...solved,
        title: `${MAP_TYPE_LABELS[mapType]}, ${size}×${size}${density}, ${getMapName(records[0]).toLowerCase()} (seed ${mapSeed})`,
        fileName: `map-${mapType}-${size}${boulderPct === null ? '' : `-${boulderPct}pct`}-${mapIndex}.png`
    };
    renderLegend(solved.legend);
    container.replaceChildren(...solved.panels.map(createPanel));
}

/** Shows a map of a condition. It keeps the chosen map for as long as the condition stays the same. */
export function renderMaps(run, condition, metric) {
    recordsByMap = Map.groupBy(selectRecords(run, condition), ({ mapIndex }) => mapIndex);
    const conditionKey = JSON.stringify([run.id, condition]);
    const previous = select.value;
    renderOptions(metric);
    getElement('lab-maps-campaign-hint').hidden = condition.mapType !== 'campaign';

    if (conditionKey === shownCondition) {
        select.value = previous;
        return;
    }
    shownCondition = conditionKey;
    renderMap();
}

/** @param {(name: string, content: Blob) => void} download */
export function initLabMaps(download) {
    select.addEventListener('change', renderMap);
    saveButton.addEventListener('click', () => {
        const { title, panels, legend, fileName } = figure;
        drawFigure(title, panels, legend).toBlob((blob) => download(fileName, blob), 'image/png');
    });
}
