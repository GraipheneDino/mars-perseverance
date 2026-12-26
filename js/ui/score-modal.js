import { PASSING_SCORE } from '../config.js';
import { ALGORITHM_NAMES } from '../data/algorithms.js';
import { closeModal, getElement, openModal } from './dom.js';

const OPEN_DELAY_MS = 100; // Lets the modal render first, so that its transitions play.
const COUNT_INTERVAL_MS = 15;
const COUNT_STEP = 2;
const MESSAGE_CLASSES = 'text-center text-sm font-bold mt-4 uppercase tracking-widest';

const modal = getElement('modal');
const content = getElement('modal-content');
const progressBar = getElement('modal-progress');
const scoreText = getElement('modal-score');
const messageText = getElement('modal-message');
const nextButton = getElement('btn-next');

let openTimeout = null;
let countInterval = null;
let handleNext = null;
let handleRetry = null;

function getVerdict(score) {
    if (score > 100) return { message: 'Outstanding. AI bypassed.', color: 'text-[#66fcf1]' };
    if (score === 100) return { message: 'Optimal route confirmed.', color: 'text-green-400' };
    if (score >= PASSING_SCORE) return { message: 'Acceptable. Minor energy waste.', color: 'text-yellow-400' };
    return { message: 'Warning: Severe battery drain.', color: 'text-red-400' };
}

function showMessage({ message, color }) {
    messageText.textContent = message;
    messageText.className = `${MESSAGE_CLASSES} ${color}`;
}

function animateScore(score) {
    const target = Math.min(score, 100);
    let current = 0;
    progressBar.style.width = `${target}%`;

    countInterval = setInterval(() => {
        current = Math.min(current + COUNT_STEP, target);
        scoreText.textContent = `${Math.floor(current)}%`;
        if (current < target) return;

        clearInterval(countInterval);
        if (score > 100) scoreText.textContent = '>100%';
        showMessage(getVerdict(score));
    }, COUNT_INTERVAL_MS);
}

function hideScoreModal() {
    clearTimeout(openTimeout);
    clearInterval(countInterval);
    closeModal(modal);
    content.classList.replace('scale-100', 'scale-95');
    progressBar.style.width = '0%';
}

/** Browsers round clocks to 0.1 ms, which is longer than most plans take. */
function formatTime(timeMs) {
    return timeMs < 0.1 ? '< 0.1 ms' : `${timeMs.toFixed(1)} ms`;
}

/**
 * @param {object} options
 * @param {number} options.score Player efficiency in percent.
 * @param {number} options.bestCost
 * @param {number} options.playerCost
 * @param {number} options.algorithmCost Infinity if the chosen algorithm found no route.
 * @param {import('../core/pathfinding.js').Algorithm} options.algorithm
 * @param {{ timeMs: number, peakMemory: number, evaluated: number }} options.stats
 * @param {string} options.nextLabel
 * @param {() => void} options.onNext
 * @param {() => void} options.onRetry
 */
export function showScoreModal({
    score, bestCost, playerCost, algorithmCost, algorithm, stats, nextLabel, onNext, onRetry
}) {
    getElement('modal-algo-name').textContent = `Comparison: ${ALGORITHM_NAMES[algorithm]}`;
    getElement('modal-optimal').textContent = bestCost;
    getElement('modal-algo-label').textContent = ALGORITHM_NAMES[algorithm];
    getElement('modal-algo-cost').textContent = algorithmCost === Infinity ? 'No route' : algorithmCost;
    getElement('modal-player').textContent = playerCost;
    getElement('modal-stat-time').textContent = formatTime(stats.timeMs);
    getElement('modal-stat-mem').textContent = stats.peakMemory;
    getElement('modal-stat-eval').textContent = stats.evaluated;
    scoreText.textContent = '0%';
    messageText.textContent = '';
    nextButton.textContent = nextLabel;
    handleNext = onNext;
    handleRetry = onRetry;

    openModal(modal);
    openTimeout = setTimeout(() => {
        content.classList.replace('scale-95', 'scale-100');
        animateScore(score);
    }, OPEN_DELAY_MS);
}

export function initScoreModal() {
    nextButton.addEventListener('click', () => {
        hideScoreModal();
        handleNext();
    });
    getElement('btn-retry').addEventListener('click', () => {
        hideScoreModal();
        handleRetry();
    });
}
