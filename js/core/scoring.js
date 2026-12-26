import { BATTERY_BONUS } from '../config.js';

/**
 * Battery drain of the player's path. The starting tile is free.
 *
 * @param {{ cost: number, isBattery: boolean }[]} path
 */
export function calculatePathCost(path) {
    return path
        .slice(1)
        .reduce((total, node) => total + node.cost - (node.isBattery ? BATTERY_BONUS : 0), 0);
}

/** Player efficiency relative to the AI, in percent. Above 100 means the player beat it. */
export function calculateScore(aiCost, playerCost) {
    if (aiCost === playerCost) return 100; // Also covers 0 / 0, which batteries make possible.
    return (aiCost / playerCost) * 100;
}
