import { RESTORE_PROGRESS, STORAGE_KEYS } from '../config.js';
import { loadValue, saveValue } from './storage.js';

const DEFAULT_UNLOCKED = [1];

const unlockedLevels = new Set(
    RESTORE_PROGRESS ? loadValue(STORAGE_KEYS.UNLOCKED_LEVELS, DEFAULT_UNLOCKED) : DEFAULT_UNLOCKED
);

export function isLevelUnlocked(id) {
    return unlockedLevels.has(id);
}

export function unlockLevel(id) {
    unlockedLevels.add(id);
    saveValue(STORAGE_KEYS.UNLOCKED_LEVELS, [...unlockedLevels]);
}
