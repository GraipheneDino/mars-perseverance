import { PASSING_SCORE, TERRAIN } from '../config.js';
import { isAdjacent, isSamePosition } from '../core/position.js';
import { isLevelUnlocked, recordScore, unlockLevel } from '../core/progress.js';
import { planRoute } from '../core/route-planner.js';
import { calculatePathCost, calculateScore } from '../core/scoring.js';
import { createTimerGroup } from '../core/timer-group.js';
import { LEVELS } from '../data/levels.js';
import { frameGrid, MOBILE_BREAKPOINT, resetView, zoomBy } from '../scene/camera.js';
import { getCanvas, isWebGLAvailable } from '../scene/engine.js';
import { clearLevel, driveRover, parkRover, showLevel } from '../scene/level-view.js';
import { addMarker, clearMarkers, removeLastMarker } from '../scene/path-markers.js';
import { setupPointerControls } from '../scene/pointer-controls.js';
import { getElement } from './dom.js';
import { getEquippedSkin } from './garage.js';
import { isCurrentView, navigateTo, registerView } from './router.js';
import { showScoreModal } from './score-modal.js';
import { showToast } from './toast.js';

const ZOOM_BUTTON_STEP = 3;

/** Space around the grid when framing it, in pixels. The bottom fits the hint and zoom buttons. */
const FRAME_MARGIN = 16;
const FRAME_MARGIN_BOTTOM = 80;

const ARROW_DIRECTIONS = {
    ArrowUp: { r: -1, c: 0 },
    ArrowDown: { r: 1, c: 0 },
    ArrowLeft: { r: 0, c: -1 },
    ArrowRight: { r: 0, c: 1 }
};

/** Timing of the AI playback after the player's drive. */
const VISIT_INTERVAL_MS = 20;
const ROUTE_DELAY_MS = 300;
const ROUTE_INTERVAL_MS = 40;
const SCORE_DELAY_MS = 600;

const gamePanel = getElement('game-panel');
const headerStats = getElement('header-stats');
const playerCostText = getElement('player-cost');
const instructions = getElement('instruction-toast');
const evaluateButton = getElement('btn-evaluate');

/** Pending playback steps. Cancelled whenever the attempt ends. */
const timers = createTimerGroup();

/** @type {import('../core/route-planner.js').Level | null} */
let level = null;
let path = [];

/**
 * While idle, the path may be partial: it can be continued from its last tile.
 * @type {'idle'|'drawing'|'complete'|'evaluating'}
 */
let phase = 'idle';

function resetAttempt() {
    timers.clear();
    clearMarkers();
    parkRover(level);
    path = [];
    phase = 'idle';

    renderPlayerCost();
    playerCostText.classList.remove('text-[#66fcf1]');
    instructions.classList.remove('hidden');
    evaluateButton.disabled = false;
    evaluateButton.textContent = 'Run Evaluation';
}

function renderPlayerCost() {
    playerCostText.textContent = calculatePathCost(path);
}

function addToPath({ r, c, cost }) {
    const isWaypoint = isSamePosition({ r, c }, level.waypoint);
    const isBattery = (level.batteries ?? []).some((battery) => isSamePosition(battery, { r, c }));
    path.push({ r, c, cost, isWaypoint, isBattery });
    addMarker('player', { r, c }, cost);
    renderPlayerCost();

    if (!isSamePosition({ r, c }, level.end)) return;
    phase = 'complete';
    playerCostText.classList.add('text-[#66fcf1]');
    instructions.classList.add('hidden');
}

function handleTilePress(tile) {
    if (phase !== 'idle') return;

    if (path.length > 0 && isSamePosition(tile, path.at(-1))) {
        phase = 'drawing';
    } else if (isSamePosition(tile, level.start)) {
        resetAttempt();
        phase = 'drawing';
        addToPath(tile);
    } else {
        showToast(path.length > 0 ? 'Continue from the end of your path.' : 'Draw starting from the Rover.');
    }
}

function undoStep() {
    path.pop();
    removeLastMarker('player');
    renderPlayerCost();
}

/** Extends the path onto a tile, or undoes the last step when moving back. */
function moveTo(tile) {
    if (tile.cost === TERRAIN.BOULDER || !isAdjacent(tile, path.at(-1))) return;

    if (isSamePosition(tile, path.at(-2))) {
        undoStep();
        return;
    }
    if (path.some((node) => isSamePosition(node, tile))) return;

    const isMissingCore = level.waypoint && !path.some((node) => node.isWaypoint);
    if (isMissingCore && isSamePosition(tile, level.end)) {
        showToast('Collect the Science Core first.');
        return;
    }
    addToPath(tile);
}

function handleDrawEnd() {
    phase = 'idle';
    if (path.length > 1) showToast('Path incomplete. Continue from where it ends.');
}

function handleKeyDown(event) {
    if (!isCurrentView('game') || phase !== 'idle' || event.target.matches('select, input')) return;

    const direction = ARROW_DIRECTIONS[event.key];
    if (!direction && event.key !== 'Backspace') return;
    event.preventDefault();

    if (!direction) {
        if (path.length > 1) undoStep();
        return;
    }

    if (path.length === 0) addToPath({ ...level.start, cost: level.grid[level.start.r][level.start.c] });
    const r = path.at(-1).r + direction.r;
    const c = path.at(-1).c + direction.c;
    const cost = level.grid[r]?.[c];
    if (cost !== undefined) moveTo({ r, c, cost });
}

function getNextStep(hasPassed) {
    if (level.id === 'custom') {
        return { nextLabel: 'Back to Builder', onNext: () => navigateTo('builder') };
    }

    const nextLevel = LEVELS.find(({ id }) => id === level.id + 1);
    if (nextLevel && isLevelUnlocked(nextLevel.id)) {
        return { nextLabel: 'Next Sector', onNext: () => navigateTo('game', { level: nextLevel }) };
    }
    return {
        nextLabel: hasPassed ? 'Mission Complete' : 'All Sectors',
        onNext: () => navigateTo('missions')
    };
}

function finishEvaluation(algorithm, route) {
    // A* finds the best route in every sector, so it sets the bar whichever algorithm is shown.
    const bestCost = planRoute(level, 'astar').cost;
    const playerCost = calculatePathCost(path);
    const score = calculateScore(bestCost, playerCost, level.batteries?.length);
    const hasPassed = score >= PASSING_SCORE;

    if (level.id !== 'custom') {
        recordScore(level.id, score);
        if (hasPassed && level.id < LEVELS.length) unlockLevel(level.id + 1);
    }

    showScoreModal({
        score,
        bestCost,
        playerCost,
        algorithmCost: route.cost,
        algorithm,
        stats: route.stats,
        ...getNextStep(hasPassed),
        onRetry: resetAttempt
    });
}

/** Shows the tiles the AI explored, then its route, then calls onComplete. */
function playRoute({ visitedOrder, path: route }, onComplete) {
    const getTerrain = ({ r, c }) => level.grid[r][c];

    visitedOrder.forEach((node, index) => {
        timers.schedule(() => addMarker('visited', node, getTerrain(node)), index * VISIT_INTERVAL_MS);
    });

    const routeStart = visitedOrder.length * VISIT_INTERVAL_MS + ROUTE_DELAY_MS;
    route.forEach((node, index) => {
        timers.schedule(() => addMarker('route', node, getTerrain(node)), routeStart + index * ROUTE_INTERVAL_MS);
    });

    timers.schedule(onComplete, routeStart + route.length * ROUTE_INTERVAL_MS + SCORE_DELAY_MS);
}

function evaluate() {
    if (phase === 'evaluating') return;
    if (phase !== 'complete') {
        showToast('Establish route to Relay first.');
        return;
    }

    phase = 'evaluating';
    evaluateButton.disabled = true;
    evaluateButton.textContent = 'Executing...';

    const algorithm = getElement('algo-select').value;
    const route = planRoute(level, algorithm);
    const finish = () => finishEvaluation(algorithm, route);

    driveRover(path, () => {
        if (route.cost === Infinity || !isWebGLAvailable()) finish();
        else playRoute(route, finish);
    });
}

/** Fits the grid into the part of the screen that the header and panel leave free. */
function frameLevel() {
    const panel = gamePanel.getBoundingClientRect();
    const isPanelOnTop = window.innerWidth < MOBILE_BREAKPOINT;
    frameGrid({
        left: (isPanelOnTop ? 0 : panel.right) + FRAME_MARGIN,
        right: window.innerWidth - FRAME_MARGIN,
        top: (isPanelOnTop ? panel.bottom : panel.top) + FRAME_MARGIN,
        bottom: window.innerHeight - FRAME_MARGIN_BOTTOM
    });
}

function enterGame(params) {
    level = params.level;
    getElement('current-level-title').textContent = level.title;
    headerStats.classList.remove('hidden');
    showLevel(level, getEquippedSkin());
    resetAttempt();
    resetView();
    frameLevel();
}

function leaveGame() {
    timers.clear();
    clearLevel();
    resetView();
    headerStats.classList.add('hidden');
    level = null;
    path = [];
    phase = 'idle';
}

export function initGame() {
    registerView('game', { element: getElement('view-game'), onEnter: enterGame, onLeave: leaveGame });

    // The guide would cover most of the board on a small screen.
    getElement('terrain-guide').open = window.innerWidth >= MOBILE_BREAKPOINT;

    evaluateButton.addEventListener('click', evaluate);
    getElement('btn-reset').addEventListener('click', resetAttempt);
    getElement('btn-back-menu').addEventListener('click', () => navigateTo('missions'));
    getElement('btn-zoom-in').addEventListener('click', () => zoomBy(-ZOOM_BUTTON_STEP));
    getElement('btn-zoom-out').addEventListener('click', () => zoomBy(ZOOM_BUTTON_STEP));

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', () => {
        if (isCurrentView('game')) frameLevel();
    });

    if (!isWebGLAvailable()) return;
    setupPointerControls(getCanvas(), {
        isZoomEnabled: () => isCurrentView('game') || isCurrentView('garage'),
        isOrbitLocked: () => phase === 'evaluating',
        isDrawing: () => phase === 'drawing',
        onTilePress: handleTilePress,
        onTileDraw: moveTo,
        onDrawEnd: handleDrawEnd,
        onDrawCancel: () => { if (phase === 'drawing') phase = 'idle'; }
    });
}
