/** Small SVG charts for the Benchmark Lab. Colors come from css/styles.css. */

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const HEIGHT = 300;
const MIN_WIDTH = 300;
const MARGIN = { top: 16, right: 20, bottom: 44, left: 64 };
const LABEL_HEIGHT = 15;

function createSvg(name, attributes = {}, text) {
    const element = document.createElementNS(SVG_NAMESPACE, name);
    Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
    if (text !== undefined) element.textContent = text;
    return element;
}

function createElement(name, className, text) {
    const element = document.createElement(name);
    element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
}

export function formatNumber(value, digits = 0) {
    if (value === null) return '–';
    // Small values keep three significant digits, so that short times don't all read 0.00.
    if (value !== 0 && Math.abs(value) < 1 && digits > 0) return String(Number(value.toPrecision(3)));
    return value.toLocaleString('en-US', { maximumFractionDigits: digits });
}

function formatTick(value) {
    if (Math.abs(value) >= 10000) return value.toLocaleString('en-US', { notation: 'compact' });
    return String(Number(value.toPrecision(6)));
}

function getLinearTicks(max) {
    const rough = (max || 1) / 4;
    const magnitude = 10 ** Math.floor(Math.log10(rough));
    const step = [1, 2, 5, 10].find((factor) => factor * magnitude >= rough) * magnitude;
    return Array.from({ length: Math.ceil((max || 1) / step) + 1 }, (_, i) => i * step);
}

function getLogTicks(min, max) {
    const first = Math.floor(Math.log10(min));
    const last = Math.max(Math.ceil(Math.log10(max)), first + 1);
    return Array.from({ length: last - first + 1 }, (_, i) => 10 ** (first + i));
}

/** Maps values to pixels. A linear scale starts at zero, so it expects no negative values. */
function createScale(values, [from, to], isLog) {
    const max = Math.max(...values);
    const ticks = isLog ? getLogTicks(Math.min(...values), max) : getLinearTicks(max);
    const transform = isLog ? Math.log10 : (value) => value;
    const low = transform(ticks[0]);
    const high = transform(ticks.at(-1));
    const scale = (value) => from + ((transform(value) - low) / (high - low)) * (to - from);
    return { scale, ticks };
}

/** Builds the frame shared by all charts: SVG, tooltip, gridlines and axis titles. */
function createFrame(container, { title, xLabel, yLabel }) {
    const width = Math.max(MIN_WIDTH, container.clientWidth);
    const svg = createSvg('svg', {
        viewBox: `0 0 ${width} ${HEIGHT}`, width: '100%', height: HEIGHT, role: 'img', 'aria-label': title
    });
    const tooltip = createElement('div', 'chart-tooltip');
    tooltip.hidden = true;
    container.replaceChildren(svg, tooltip);

    const area = { left: MARGIN.left, right: width - MARGIN.right, top: MARGIN.top, bottom: HEIGHT - MARGIN.bottom };
    svg.append(
        createSvg('text', { class: 'chart-axis-title', x: (area.left + area.right) / 2, y: HEIGHT - 6, 'text-anchor': 'middle' }, xLabel),
        createSvg('text', {
            class: 'chart-axis-title', 'text-anchor': 'middle',
            transform: `translate(14 ${(area.top + area.bottom) / 2}) rotate(-90)`
        }, yLabel)
    );
    return { svg, tooltip, area, width };
}

function drawYAxis(svg, area, { scale, ticks }) {
    for (const tick of ticks) {
        const y = scale(tick);
        svg.append(
            createSvg('line', { class: 'chart-grid', x1: area.left, x2: area.right, y1: y, y2: y }),
            createSvg('text', { class: 'chart-tick', x: area.left - 8, y: y + 4, 'text-anchor': 'end' }, formatTick(tick))
        );
    }
}

function drawXTick(svg, area, x, label) {
    svg.append(createSvg('text', { class: 'chart-tick', x, y: area.bottom + 18, 'text-anchor': 'middle' }, label));
}

/** @param {{ value: string, label: string, series?: string }[]} rows */
function showTooltip(tooltip, x, width, heading, rows) {
    const list = rows.map(({ value, label, series }) => {
        const row = createElement('div', 'chart-tooltip-row');
        if (series) {
            const key = createElement('span', 'chart-line-key');
            key.dataset.series = series;
            row.append(key);
        }
        row.append(createElement('strong', '', value), createElement('span', '', label));
        return row;
    });
    tooltip.replaceChildren(createElement('div', 'chart-tooltip-heading', heading), ...list);
    tooltip.hidden = false;
    tooltip.style.left = x > width / 2 ? '' : `${x + 14}px`;
    tooltip.style.right = x > width / 2 ? `${width - x + 14}px` : '';
}

/**
 * Line chart with a legend, and a crosshair that lists every series.
 *
 * @param {HTMLElement} container
 * @param {object} options
 * @param {{ id: string, name: string, points: { x: number, y: number }[] }[]} options.series
 *     `id` selects the color.
 * @param {boolean} options.isLog Logarithmic y axis.
 * @param {(value: number) => string} options.formatY
 * @param {(value: number) => string} options.formatX
 */
export function drawLineChart(container, { title, series, xLabel, yLabel, isLog, formatX, formatY }) {
    const { svg, tooltip, area, width } = createFrame(container, { title, xLabel, yLabel });
    const xValues = [...new Set(series.flatMap(({ points }) => points.map(({ x }) => x)))].sort((a, b) => a - b);
    const yValues = series.flatMap(({ points }) => points.map(({ y }) => y));

    const inset = 24;
    const xRange = xValues.at(-1) - xValues[0];
    const getX = (value) => area.left + inset + ((value - xValues[0]) / xRange) * (area.right - area.left - 2 * inset);
    const yAxis = createScale(yValues, [area.bottom, area.top], isLog);

    drawYAxis(svg, area, yAxis);
    xValues.forEach((value) => drawXTick(svg, area, getX(value), formatX(value)));

    const crosshair = createSvg('line', { class: 'chart-crosshair', y1: area.top, y2: area.bottom, visibility: 'hidden' });
    svg.append(crosshair);
    for (const { id, points } of series) {
        const positions = points.map(({ x, y }) => [getX(x), yAxis.scale(y)]);
        svg.append(createSvg('polyline', { class: 'chart-line', 'data-series': id, points: positions.join(' ') }));
        positions.forEach(([cx, cy]) => svg.append(createSvg('circle', { class: 'chart-dot', 'data-series': id, cx, cy, r: 4 })));
    }

    let activeIndex = -1;
    function activate(index) {
        activeIndex = index;
        const value = xValues[index];
        const x = getX(value);
        crosshair.setAttribute('x1', x);
        crosshair.setAttribute('x2', x);
        crosshair.setAttribute('visibility', 'visible');
        const rows = series
            .map(({ id, name, points }) => ({ series: id, label: name, y: points.find((point) => point.x === value)?.y }))
            .filter(({ y }) => y !== undefined)
            .sort((a, b) => b.y - a.y)
            .map((row) => ({ ...row, value: formatY(row.y) }));
        showTooltip(tooltip, x, width, formatX(value), rows);
    }
    function deactivate() {
        activeIndex = -1;
        crosshair.setAttribute('visibility', 'hidden');
        tooltip.hidden = true;
    }

    svg.setAttribute('tabindex', '0');
    svg.addEventListener('pointermove', (event) => {
        const x = event.clientX - svg.getBoundingClientRect().left;
        const distances = xValues.map((value) => Math.abs(getX(value) - x));
        activate(distances.indexOf(Math.min(...distances)));
    });
    svg.addEventListener('pointerleave', deactivate);
    svg.addEventListener('focus', () => { if (activeIndex < 0) activate(0); });
    svg.addEventListener('blur', deactivate);
    svg.addEventListener('keydown', ({ key }) => {
        if (key === 'ArrowRight') activate(Math.min(activeIndex + 1, xValues.length - 1));
        if (key === 'ArrowLeft') activate(Math.max(activeIndex - 1, 0));
    });

    const legend = createElement('div', 'chart-legend');
    series.forEach(({ id, name }) => {
        const item = createElement('span', 'chart-legend-item');
        const key = createElement('span', 'chart-line-key');
        key.dataset.series = id;
        item.append(key, document.createTextNode(name));
        legend.append(item);
    });
    container.prepend(legend);
}

/** Moves labels apart vertically. Returns the new y of each, in the order given. */
function spreadLabels(positions, top, bottom) {
    const order = positions.map((y, index) => ({ y, index })).sort((a, b) => a.y - b.y);
    order.forEach((label, i) => {
        label.y = Math.max(label.y, i === 0 ? top : order[i - 1].y + LABEL_HEIGHT);
    });
    // Labels pushed past the bottom move back up, and so do only those in their way.
    const result = [];
    let limit = bottom;
    order.reverse().forEach(({ y, index }) => {
        result[index] = Math.min(y, limit);
        limit = result[index] - LABEL_HEIGHT;
    });
    return result;
}

/**
 * Scatter chart of a few named points. Names, not colors, tell the points apart.
 *
 * @param {HTMLElement} container
 * @param {object} options
 * @param {{ name: string, x: number, y: number }[]} options.points
 */
export function drawLabeledScatter(container, { title, points, xLabel, yLabel, formatX, formatY }) {
    const { svg, tooltip, area, width } = createFrame(container, { title, xLabel, yLabel });
    const labelSpace = 104;
    const xAxis = createScale(points.map(({ x }) => x), [area.left, area.right - labelSpace], false);
    const yAxis = createScale(points.map(({ y }) => y), [area.bottom, area.top], false);

    drawYAxis(svg, area, yAxis);
    xAxis.ticks.forEach((tick) => drawXTick(svg, area, xAxis.scale(tick), formatTick(tick)));

    const labelYs = spreadLabels(points.map(({ y }) => yAxis.scale(y)), area.top + 4, area.bottom - 4);
    points.forEach(({ name, x, y }, index) => {
        const cx = xAxis.scale(x);
        const cy = yAxis.scale(y);
        const labelY = labelYs[index];
        const show = () => showTooltip(tooltip, cx, width, name, [
            { value: formatY(y), label: yLabel },
            { value: formatX(x), label: xLabel }
        ]);
        const hide = () => { tooltip.hidden = true; };

        if (Math.abs(labelY - cy) > 3) {
            svg.append(createSvg('line', { class: 'chart-leader', x1: cx, y1: cy, x2: cx + 14, y2: labelY }));
        }
        svg.append(
            createSvg('text', { class: 'chart-label', x: cx + 17, y: labelY + 4 }, name),
            createSvg('circle', { class: 'chart-dot', 'data-series': 'single', cx, cy, r: 5 })
        );
        const target = createSvg('circle', { class: 'chart-target', cx, cy, r: 14, tabindex: 0, 'aria-label': name });
        target.addEventListener('pointerenter', show);
        target.addEventListener('focus', show);
        target.addEventListener('pointerleave', hide);
        target.addEventListener('blur', hide);
        svg.append(target);
    });
}
