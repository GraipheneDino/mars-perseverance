import { TERRAIN } from '../config.js';
import { isAdjacent, isSamePosition } from '../core/position.js';
import { unlockLevel } from '../core/progress.js';
import { planRoute } from '../core/route-planner.js';
import { calculatePathCost, calculateScore } from '../core/scoring.js';
import { createTimerGroup } from '../core/timer-group.js';
import { LEVELS } from '../data/levels.js';
import { zoomBy } from '../scene/camera.js';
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
const INCOMPLETE_RESET_MS = 1000;
const MISSING_CORE_RESET_MS = 1500;

/** Timing of the AI playback after the player's drive. */
const VISIT_INTERVAL_MS = 20;
const ROUTE_DELAY_MS = 300;
const ROUTE_INTERVAL_MS = 40;
const SCORE_DELAY_MS = 600;

const headerStats = getElement('header-stats');
const playerCostText = getElement('player-cost');
const instructions = getElement('instruction-toast');
const evaluateButton = getElement('btn-evaluate');

/** Pending resets and playback steps. Cancelled whenever the attempt ends. */
const timers = createTimerGroup();

/** @type {import('../core/route-planner.js').Level | null} */
let level = null;
let path = [];

/** @type {'idle'|'drawing'|'complete'|'evaluating'} */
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

function rejectPath(message, resetDelay) {
    phase = 'idle';
    showToast(message);
    timers.schedule(resetAttempt, resetDelay);
}

function addToPath({ r, c, cost }) {
    const isWaypoint = isSamePosition({ r, c }, level.waypoint);
    const isBattery = (level.batteries ?? []).some((battery) => isSamePosition(battery, { r, c }));
    path.push({ r, c, cost, isWaypoint, isBattery });
    addMarker('player', { r, c }, cost);
    renderPlayerCost();

    if (!isSamePosition({ r, c }, level.end)) return;

    if (level.waypoint && !path.some((node) => node.isWaypoint)) {
        rejectPath('ERROR: Science Core not collected!', MISSING_CORE_RESET_MS);
        return;
    }
    phase = 'complete';
    playerCostText.classList.add('text-[#66fcf1]');
    instructions.classList.add('hidden');
}

function handleTilePress(tile) {
    if (phase !== 'idle') return;
    if (isSamePosition(tile, level.start)) {
        resetAttempt();
        phase = 'drawing';
        addToPath(tile);
    } else if (path.length === 0) {
        showToast('Draw starting from the Rover.');
    }
}

function handleTileDraw(tile) {
    if (tile.cost === TERRAIN.BOULDER || !isAdjacent(tile, path.at(-1))) return;

    if (isSamePosition(tile, path.at(-2))) {
        // Moving back onto the previous tile undoes the last step.
        path.pop();
        removeLastMarker('player');
        renderPlayerCost();
    } else if (!path.some((node) => isSamePosition(node, tile))) {
        addToPath(tile);
    }
}

function getNextStep() {
    if (level.id === 'custom') {
        return { nextLabel: 'Back to Builder', onNext: () => navigateTo('builder') };
    }
    const nextLevel = LEVELS.find(({ id }) => id === level.id + 1);
    return {
        nextLabel: 'Next Sector',
        onNext: () => (nextLevel ? navigateTo('game', { level: nextLevel }) : navigateTo('missions'))
    };
}

function finishEvaluation(algorithm, route) {
    const playerCost = calculatePathCost(path);
    const hasPassed = route.cost !== Infinity && calculateScore(route.cost, playerCost) >= 100;
    let nextStep = getNextStep();

    if (hasPassed && level.id === LEVELS.length) {
        nextStep = { nextLabel: 'Mission Complete', onNext: () => window.location.reload() };
    } else if (hasPassed && level.id !== 'custom') {
        unlockLevel(level.id + 1);
    }

    showScoreModal({
        aiCost: route.cost,
        playerCost,
        algorithm,
        stats: route.stats,
        ...nextStep,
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

function enterGame(params) {
    level = params.level;
    getElement('current-level-title').textContent = level.title;
    headerStats.classList.remove('hidden');
    showLevel(level, getEquippedSkin());
    resetAttempt();
}

function leaveGame() {
    timers.clear();
    clearLevel();
    headerStats.classList.add('hidden');
    level = null;
    path = [];
    phase = 'idle';
}

export function initGame() {
    registerView('game', { element: getElement('view-game'), onEnter: enterGame, onLeave: leaveGame });

    evaluateButton.addEventListener('click', evaluate);
    getElement('btn-reset').addEventListener('click', resetAttempt);
    getElement('btn-back-menu').addEventListener('click', () => navigateTo('missions'));
    getElement('btn-zoom-in').addEventListener('click', () => zoomBy(-ZOOM_BUTTON_STEP));
    getElement('btn-zoom-out').addEventListener('click', () => zoomBy(ZOOM_BUTTON_STEP));

    if (!isWebGLAvailable()) return;
    setupPointerControls(getCanvas(), {
        isZoomEnabled: () => isCurrentView('game') || isCurrentView('garage'),
        isOrbitLocked: () => phase === 'evaluating',
        isDrawing: () => phase === 'drawing',
        onTilePress: handleTilePress,
        onTileDraw: handleTileDraw,
        onDrawEnd: () => rejectPath('Path incomplete. Reach the Relay.', INCOMPLETE_RESET_MS),
        onDrawCancel: () => { if (phase === 'drawing') phase = 'idle'; }
    });
}
