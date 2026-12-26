/** Draws solved maps on canvases, for the Benchmark Lab. */
import { TERRAIN } from '../config.js';

/** Terrains go from dark to light in the order of their cost. Searched tiles are tinted blue. */
const COLORS = {
    [TERRAIN.CRUST]: { plain: '#4a3228', searched: '#2f7f95' },
    [TERRAIN.CRATER]: { plain: '#7d523c', searched: '#57a5b5' },
    [TERRAIN.SAND]: { plain: '#b98a5e', searched: '#93cdd2' },
    [TERRAIN.BOULDER]: { plain: '#050505' }
};
const ROUTE_COLOR = '#ffe04d';
const OUTLINE_COLOR = '#0b0c10';

const LEGEND = [
    { label: 'Crust (1)', color: COLORS[TERRAIN.CRUST].plain },
    { label: 'Crater (3)', color: COLORS[TERRAIN.CRATER].plain },
    { label: 'Sand (5)', color: COLORS[TERRAIN.SAND].plain },
    { label: 'Boulder', color: COLORS[TERRAIN.BOULDER].plain },
    { label: 'Searched (lighter = costlier)', color: COLORS[TERRAIN.CRATER].searched },
    { label: 'Route', color: ROUTE_COLOR }
];
const MARKER_NAMES = { S: 'start', G: 'goal', C: 'science core', B: 'battery' };

const MAP_PIXELS = 600;
const MARKER_RADIUS = 13;

const FIGURE = { columns: 3, panel: 600, gap: 40, margin: 40, titleHeight: 60, captionHeight: 84, legendHeight: 70 };

/** Letters by tile number. */
function getMarkers({ start, end, waypoint, batteries }) {
    return [
        [start, 'S'], [end, 'G'],
        ...(waypoint === null ? [] : [[waypoint, 'C']]),
        ...batteries.map((tile) => [tile, 'B'])
    ];
}

/** Describes the colors and letters used for a map. */
export function getLegend(problem) {
    const letters = [...new Set(getMarkers(problem).map(([, letter]) => letter))];
    return { colors: LEGEND, markers: letters.map((letter) => `${letter} = ${MARKER_NAMES[letter]}`).join(', ') };
}

/**
 * @param {ReturnType<typeof import('../research/benchmark.js').createProblem>} problem
 * @param {{ path: Uint32Array, visited: Uint32Array }} result
 * @returns {HTMLCanvasElement}
 */
export function drawMap(problem, { path, visited }) {
    const { rows, cols, costs } = problem.space;
    const tileSize = Math.max(2, Math.round(MAP_PIXELS / cols));
    const canvas = document.createElement('canvas');
    canvas.width = cols * tileSize;
    canvas.height = rows * tileSize;
    const context = canvas.getContext('2d');
    const getCenter = (tile) => [(tile % cols + 0.5) * tileSize, (Math.floor(tile / cols) + 0.5) * tileSize];

    const isSearched = new Uint8Array(costs.length);
    // Results leave the start and the end out of `visited`. The route includes them.
    for (const tiles of [visited, path]) tiles.forEach((tile) => { isSearched[tile] = 1; });
    costs.forEach((cost, tile) => {
        context.fillStyle = COLORS[cost][isSearched[tile] ? 'searched' : 'plain'];
        context.fillRect((tile % cols) * tileSize, Math.floor(tile / cols) * tileSize, tileSize, tileSize);
    });

    const lineWidth = Math.min(10, Math.max(3, tileSize * 0.4));
    context.lineJoin = 'round';
    for (const [color, width] of [[OUTLINE_COLOR, lineWidth + 3], [ROUTE_COLOR, lineWidth]]) {
        context.strokeStyle = color;
        context.lineWidth = width;
        context.beginPath();
        path.forEach((tile) => context.lineTo(...getCenter(tile)));
        context.stroke();
    }

    context.font = `bold ${MARKER_RADIUS * 1.4}px sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    for (const [tile, letter] of getMarkers(problem)) {
        // Markers are larger than small tiles, so they are kept inside the map.
        const [x, y] = getCenter(tile).map((value) =>
            Math.min(canvas.width - MARKER_RADIUS - 2, Math.max(MARKER_RADIUS + 2, value)));
        context.beginPath();
        context.arc(x, y, MARKER_RADIUS, 0, 2 * Math.PI);
        context.fillStyle = '#ffffff';
        context.fill();
        context.strokeStyle = OUTLINE_COLOR;
        context.lineWidth = 2;
        context.stroke();
        context.fillStyle = OUTLINE_COLOR;
        context.fillText(letter, x, y + 1);
    }
    return canvas;
}

/**
 * Combines maps into one image on white, for papers and slides.
 *
 * @param {string} title
 * @param {{ canvas: HTMLCanvasElement, name: string, caption: string }[]} panels
 * @param {ReturnType<typeof getLegend>} legend
 * @returns {HTMLCanvasElement}
 */
export function drawFigure(title, panels, legend) {
    const { columns, panel, gap, margin, titleHeight, captionHeight, legendHeight } = FIGURE;
    // Always as wide as a full row, so that the title and the legend fit.
    const width = 2 * margin + columns * panel + (columns - 1) * gap;
    const rowCount = Math.ceil(panels.length / columns);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = margin + titleHeight + rowCount * (panel + captionHeight) + legendHeight;

    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    const write = (text, x, y, font) => {
        context.fillStyle = '#111111';
        context.font = font;
        context.fillText(text, x, y);
    };

    write(title, margin, margin + 24, 'bold 32px sans-serif');
    panels.forEach(({ canvas: map, name, caption }, index) => {
        const x = margin + (index % columns) * (panel + gap);
        const y = margin + titleHeight + Math.floor(index / columns) * (panel + captionHeight);
        context.imageSmoothingEnabled = map.width > panel;
        context.drawImage(map, x, y, panel, panel);
        write(name, x, y + panel + 30, 'bold 26px sans-serif');
        write(caption, x, y + panel + 60, '24px sans-serif');
    });

    let x = margin;
    const y = canvas.height - margin;
    for (const { label, color } of legend.colors) {
        context.fillStyle = color;
        context.fillRect(x, y - 20, 24, 24);
        write(label, x + 32, y, '22px sans-serif');
        x += 32 + context.measureText(label).width + 28;
    }
    write(legend.markers, x, y, '22px sans-serif');
    return canvas;
}
