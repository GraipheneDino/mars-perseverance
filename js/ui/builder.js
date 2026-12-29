import { GRID_SIZE, MAX_CUSTOM_BATTERIES, TERRAIN, TERRAIN_COLORS } from '../config.js';
import { isSamePosition } from '../core/position.js';
import { planRoute } from '../core/route-planner.js';
import { createGridCells, getElement } from './dom.js';
import { navigateTo, registerView } from './router.js';
import { showToast } from './toast.js';

const toolbar = getElement('builder-tools');

/** The mission being edited. Kept while the page is open, so players can return to it. */
const mission = {
    grid: Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(TERRAIN.CRUST)),
    start: { r: 0, c: 0 },
    end: { r: GRID_SIZE - 1, c: GRID_SIZE - 1 },
    waypoint: null,
    batteries: []
};

let cells = [];
let currentTool = String(TERRAIN.CRUST);
let isPainting = false;

function getCellIcon(position) {
    if (isSamePosition(position, mission.start)) return '🚙';
    if (isSamePosition(position, mission.end)) return '🚩';
    if (isSamePosition(position, mission.waypoint)) return '💎';
    if (mission.batteries.some((battery) => isSamePosition(battery, position))) return '🔋';
    return '';
}

function renderCells() {
    cells.forEach((row, r) => row.forEach((cell, c) => {
        cell.style.backgroundColor = TERRAIN_COLORS[mission.grid[r][c]];
        cell.textContent = getCellIcon({ r, c });
    }));
}

function isEndpoint(position) {
    return isSamePosition(position, mission.start) || isSamePosition(position, mission.end);
}

function toggleWaypoint(position) {
    if (isEndpoint(position)) return;
    if (isSamePosition(position, mission.waypoint)) {
        mission.waypoint = null;
        return;
    }
    clearTile(position);
    clearBoulder(position);
    mission.waypoint = position;
}

function toggleBattery(position) {
    if (isEndpoint(position) || isSamePosition(position, mission.waypoint)) return;

    const others = mission.batteries.filter((battery) => !isSamePosition(battery, position));
    if (others.length < mission.batteries.length) {
        mission.batteries = others;
    } else if (others.length < MAX_CUSTOM_BATTERIES) {
        clearBoulder(position);
        mission.batteries = [...others, position];
    } else {
        showToast(`Max ${MAX_CUSTOM_BATTERIES} Batteries allowed per sector.`);
        return;
    }
}

/** Removes whatever stands on a tile. */
function clearTile(position) {
    if (isSamePosition(position, mission.start)) mission.start = null;
    if (isSamePosition(position, mission.end)) mission.end = null;
    if (isSamePosition(position, mission.waypoint)) mission.waypoint = null;
    mission.batteries = mission.batteries.filter((battery) => !isSamePosition(battery, position));
}

function paintTerrain(position, terrain) {
    // Only boulders displace what stands on them: nothing could reach it.
    if (terrain === TERRAIN.BOULDER) clearTile(position);
    mission.grid[position.r][position.c] = terrain;
}

function placeEndpoint(name, position) {
    clearTile(position);
    clearBoulder(position);
    mission[name] = position;
}

/** Objects must stand on drivable ground. */
function clearBoulder({ r, c }) {
    if (mission.grid[r][c] === TERRAIN.BOULDER) mission.grid[r][c] = TERRAIN.CRUST;
}

function applyTool(position) {
    switch (currentTool) {
        case 'start':
        case 'end': placeEndpoint(currentTool, position); break;
        case 'waypoint': toggleWaypoint(position); break;
        case 'battery': toggleBattery(position); break;
        default: paintTerrain(position, Number(currentTool));
    }
    renderCells();
}

function selectTool(event) {
    const button = event.target.closest('.builder-tool');
    if (!button) return;
    toolbar.querySelector('.tool-active')?.classList.remove('tool-active');
    button.classList.add('tool-active');
    currentTool = button.dataset.tool;
}

function deployMission() {
    if (!mission.start || !mission.end) {
        showToast('Place both a Rover and a Relay to deploy.');
        return;
    }
    if (planRoute(mission, 'astar').cost === Infinity) {
        showToast('No route exists. Clear some Boulders.');
        return;
    }
    navigateTo('game', {
        level: {
            id: 'custom',
            title: "Custom Mission: Architect's Sandbox",
            desc: 'User-generated topography.',
            ...structuredClone(mission)
        }
    });
}

export function initBuilder() {
    cells = createGridCells(
        getElement('builder-grid'),
        'builder-cell flex items-center justify-center text-xs md:text-sm font-bold'
    );
    cells.forEach((row, r) => row.forEach((cell, c) => {
        cell.addEventListener('pointerdown', (event) => {
            // Touch input is captured by the first cell, which would block painting others.
            cell.releasePointerCapture(event.pointerId);
            isPainting = true;
            applyTool({ r, c });
        });
        cell.addEventListener('pointerenter', () => {
            if (isPainting) applyTool({ r, c });
        });
    }));
    window.addEventListener('pointerup', () => { isPainting = false; });

    registerView('builder', { element: getElement('view-builder'), onEnter: renderCells });
    toolbar.addEventListener('click', selectTool);
    getElement('btn-close-builder').addEventListener('click', () => navigateTo('missions'));
    getElement('btn-play-custom').addEventListener('click', deployMission);
}
