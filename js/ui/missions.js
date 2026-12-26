import { PASSING_SCORE } from '../config.js';
import { getBestScore, isLevelUnlocked } from '../core/progress.js';
import { LEVELS } from '../data/levels.js';
import { getElement } from './dom.js';
import { navigateTo, registerView } from './router.js';

const levelGrid = getElement('level-grid');

function getStatus(level) {
    if (!isLevelUnlocked(level.id)) return '🔒';

    const score = getBestScore(level.id);
    if (score === undefined) return '🔓';

    const icon = score >= 100 ? '⭐' : score >= PASSING_SCORE ? '✅' : '🔓';
    return `<span class="text-xs font-bold text-[#fce81a]">Best ${Math.floor(score)}% ${icon}</span>`;
}

function createLevelCard(level) {
    const isUnlocked = isLevelUnlocked(level.id);
    const name = level.title.split(': ')[1] ?? level.title;

    const card = document.createElement('div');
    card.className = `glass-panel rounded-lg p-5 flex flex-col h-full ${isUnlocked ? 'level-card cursor-pointer interactive-ui' : 'locked-level'}`;
    card.innerHTML = `
        <div class="flex justify-between items-start mb-3">
            <span class="bg-[#1f2833] text-[#45a29e] text-[10px] px-2 py-1 rounded uppercase tracking-widest font-bold border border-[#45a29e]/30">Sector ${level.id}</span>
            ${getStatus(level)}
        </div>
        <h3 class="text-xl font-bold text-white mb-2">${name}</h3>
        <p class="text-sm text-slate-400 mb-4 flex-1">${level.desc}</p>
        <div class="mt-auto flex flex-col gap-3">
            <span class="text-[10px] text-red-400 font-bold tracking-widest uppercase text-center block ${isUnlocked ? 'invisible' : ''}">🔒 Restricted Access</span>
            <button type="button" class="w-full py-2 ${isUnlocked ? 'cyber-btn' : 'bg-[#1f2833] text-slate-500'} rounded font-bold uppercase tracking-wider text-sm transition">
                ${isUnlocked ? 'Commence' : 'Locked'}
            </button>
        </div>
    `;
    if (isUnlocked) card.addEventListener('click', () => navigateTo('game', { level }));
    return card;
}

export function renderMissions() {
    levelGrid.replaceChildren(...LEVELS.map(createLevelCard));
}

export function initMissions() {
    registerView('missions', { element: getElement('view-level-select'), onEnter: renderMissions });
    getElement('btn-open-garage').addEventListener('click', () => navigateTo('garage'));
    getElement('btn-open-builder').addEventListener('click', () => navigateTo('builder'));
}
