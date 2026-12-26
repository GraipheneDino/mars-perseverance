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

/**
 * Player efficiency relative to the best route, in percent.
 *
 * Batteries can push costs to zero or below, where a plain ratio is meaningless. Adding the
 * level's total refund to both sides keeps them positive, so a cheaper route always scores higher.
 *
 * @param {number} bestCost
 * @param {number} playerCost
 * @param {number} [batteryCount] Batteries available in the level.
 */
export function calculateScore(bestCost, playerCost, batteryCount = 0) {
    const maxRefund = batteryCount * BATTERY_BONUS;
    return ((bestCost + maxRefund) / (playerCost + maxRefund)) * 100;
}
