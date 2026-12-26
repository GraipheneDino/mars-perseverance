import { RESTORE_PROGRESS, STORAGE_KEYS } from '../config.js';
import { loadValue, saveValue } from './storage.js';

const FIRST_LEVEL = 1;

function restore(key, fallback) {
    return RESTORE_PROGRESS ? loadValue(key, fallback) : fallback;
}

const savedLevels = restore(STORAGE_KEYS.UNLOCKED_LEVELS, []);
const unlockedLevels = new Set([FIRST_LEVEL, ...(Array.isArray(savedLevels) ? savedLevels : [])]);

/** Best efficiency in percent, by level id. */
const bestScores = { ...restore(STORAGE_KEYS.BEST_SCORES, {}) };

export function isLevelUnlocked(id) {
    return unlockedLevels.has(id);
}

export function unlockLevel(id) {
    unlockedLevels.add(id);
    saveValue(STORAGE_KEYS.UNLOCKED_LEVELS, [...unlockedLevels]);
}

/** Undefined if the level has never been completed. */
export function getBestScore(id) {
    return bestScores[id];
}

export function recordScore(id, score) {
    bestScores[id] = Math.max(score, bestScores[id] ?? 0);
    saveValue(STORAGE_KEYS.BEST_SCORES, bestScores);
}
