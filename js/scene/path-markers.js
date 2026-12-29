import * as THREE from 'three';
import { TERRAIN } from '../config.js';
import { createBoardCanvas } from './board-canvas.js';
import { getWorldPosition } from './coordinates.js';

const VISITED = { color: 'rgb(69 162 158 / 0.4)', size: 0.88 };
const OUTLINE = { color: 'rgb(11 12 16 / 0.75)', extraWidth: 0.09 }; // Makes the lines visible on sand
const LINE_WIDTH = 0.12;
const DOT_RADIUS = 0.13;
/** Both lines often share tiles, so each is shifted to its own side. */
const LINE_STYLES = {
    player: { color: '#66fcf1', shift: -0.08 },
    route: { color: '#fce81a', shift: 0.08 }
};

const { context, texture, clear } = createBoardCanvas();
texture.colorSpace = THREE.SRGBColorSpace;
context.lineCap = 'round';
context.lineJoin = 'round';

/** Tiles in the order they were added. */
const markers = { player: [], visited: [], route: [] };
let isOutdated = false;

/** The drawn routes and explored tiles. The ground's material shows it on top of the light. */
export const routeMap = texture;

/** @param {'player'|'visited'|'route'} type */
export function addMarker(type, tile) {
    markers[type].push(tile);
    isOutdated = true;
}

export function removeLastMarker(type) {
    markers[type].pop();
    isOutdated = true;
}

export function clearMarkers() {
    for (const list of Object.values(markers)) list.length = 0;
    isOutdated = true;
}

function drawLine(tiles, { color, shift }) {
    if (tiles.length === 0) return;
    const points = tiles.map((tile) => {
        const { x, z } = getWorldPosition(tile, TERRAIN.CRUST);
        return [x + shift, z + shift];
    });
    // Dots mark the start and the end, where the player can continue.
    for (const [style, extraWidth] of [[OUTLINE.color, OUTLINE.extraWidth], [color, 0]]) {
        context.strokeStyle = context.fillStyle = style;
        context.lineWidth = LINE_WIDTH + extraWidth;
        context.beginPath();
        points.forEach((point) => context.lineTo(...point));
        context.stroke();
        for (const [x, z] of [points[0], points.at(-1)]) {
            context.beginPath();
            context.arc(x, z, DOT_RADIUS + extraWidth / 2, 0, Math.PI * 2);
            context.fill();
        }
    }
}

/** Redraws everything if something changed. Call it once per frame: playback adds many tiles quickly. */
export function updateMarkers() {
    if (!isOutdated) return;
    isOutdated = false;

    clear();
    context.fillStyle = VISITED.color;
    for (const tile of markers.visited) {
        const { x, z } = getWorldPosition(tile, TERRAIN.CRUST);
        context.fillRect(x - VISITED.size / 2, z - VISITED.size / 2, VISITED.size, VISITED.size);
    }
    drawLine(markers.player, LINE_STYLES.player);
    drawLine(markers.route, LINE_STYLES.route);
}
