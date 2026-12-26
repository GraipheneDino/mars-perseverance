import { TERRAIN } from '../config.js';
import { findPath } from '../core/pathfinding.js';
import { createTimerGroup } from '../core/timer-group.js';
import { ALGORITHM_ARTICLES } from '../data/algorithms.js';
import { LEARN_END, LEARN_MAPS, LEARN_START } from '../data/learn-maps.js';
import { createGridCells, getElement } from './dom.js';
import { registerView } from './router.js';

const VISIT_INTERVAL_MS = 40;
const PATH_INTERVAL_MS = 50;
const PATH_DELAY_MS = 200;

const SELECTED_CLASSES = ['text-white', 'border-[#66fcf1]', 'bg-[#66fcf1]/20'];
const UNSELECTED_CLASSES = ['text-slate-400', 'border-transparent'];

const algorithmSelector = getElement('learn-algo-selector');
const simulateButton = getElement('btn-learn-simulate');
const statsPanel = getElement('learn-stats');
const timers = createTimerGroup();

let cells = [];
let currentMap = LEARN_MAPS[0];
let currentAlgorithm = 'astar';

const TERRAIN_CLASSES = {
    [TERRAIN.CRUST]: 'learn-crust',
    [TERRAIN.CRATER]: 'learn-crater',
    [TERRAIN.SAND]: 'learn-sand',
    [TERRAIN.BOULDER]: 'learn-boulder'
};

function renderMap() {
    cells = createGridCells(
        getElement('learn-grid'),
        'learn-cell flex items-center justify-center text-xs md:text-sm'
    );
    cells.forEach((row, r) => row.forEach((cell, c) => cell.classList.add(TERRAIN_CLASSES[currentMap[r][c]])));
    cells[LEARN_START.r][LEARN_START.c].textContent = '🚙';
    cells[LEARN_END.r][LEARN_END.c].textContent = '🚩';
}

function renderArticle() {
    const { title, desc, color } = ALGORITHM_ARTICLES[currentAlgorithm];
    getElement('learn-algo-info').innerHTML = `
        <h3 class="text-2xl font-bold mb-4" style="color: ${color}">${title}</h3>
        <p class="text-slate-300 text-sm md:text-base leading-relaxed">${desc}</p>
    `;
}

function setSimulateButton(label, isDisabled) {
    simulateButton.textContent = label;
    simulateButton.disabled = isDisabled;
}

/** Cancels any running simulation and clears its results. */
function resetSimulation() {
    timers.clear();
    cells.flat().forEach((cell) => cell.classList.remove('learn-visited', 'learn-path'));
    statsPanel.classList.add('opacity-0');
    setSimulateButton('Run Simulation', false);
}

function showStats(time, { peakMemory, evaluated }) {
    getElement('learn-stat-time').textContent = `${time.toFixed(2)} ms`;
    getElement('learn-stat-mem').textContent = peakMemory;
    getElement('learn-stat-eval').textContent = evaluated;
    statsPanel.classList.remove('opacity-0');
}

function runSimulation() {
    resetSimulation();
    setSimulateButton('Simulating...', true);

    const startTime = performance.now();
    const result = findPath(LEARN_START, LEARN_END, currentMap, currentAlgorithm);
    showStats(performance.now() - startTime, result);

    result.visitedOrder.forEach(({ r, c }, index) => {
        timers.schedule(() => cells[r][c].classList.add('learn-visited'), index * VISIT_INTERVAL_MS);
    });

    const pathStart = result.visitedOrder.length * VISIT_INTERVAL_MS + PATH_DELAY_MS;
    result.path.forEach(({ r, c }, index) => {
        timers.schedule(() => {
            cells[r][c].classList.remove('learn-visited');
            cells[r][c].classList.add('learn-path');
        }, pathStart + index * PATH_INTERVAL_MS);
    });

    timers.schedule(
        () => setSimulateButton('Re-run Simulation', false),
        pathStart + result.path.length * PATH_INTERVAL_MS
    );
}

function selectAlgorithm(event) {
    const selected = event.target.closest('button');
    if (!selected) return;

    for (const button of algorithmSelector.querySelectorAll('button')) {
        const isSelected = button === selected;
        SELECTED_CLASSES.forEach((className) => button.classList.toggle(className, isSelected));
        UNSELECTED_CLASSES.forEach((className) => button.classList.toggle(className, !isSelected));
    }
    currentAlgorithm = selected.dataset.algo;
    resetSimulation();
    renderArticle();
}

function selectMap(event) {
    currentMap = LEARN_MAPS[event.target.value];
    resetSimulation();
    renderMap();
}

export function initArchives() {
    renderMap();
    renderArticle();

    registerView('archives', { element: getElement('view-learning'), onLeave: resetSimulation });
    algorithmSelector.addEventListener('click', selectAlgorithm);
    getElement('learn-map-selector').addEventListener('change', selectMap);
    simulateButton.addEventListener('click', runSimulation);
}
