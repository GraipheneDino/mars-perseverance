import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculatePathCost, calculateScore } from '../js/core/scoring.js';

test('path cost skips the starting tile and refunds batteries', () => {
    assert.equal(calculatePathCost([]), 0);
    assert.equal(calculatePathCost([{ cost: 5 }, { cost: 3 }, { cost: 1, isBattery: true }]), -6);
});

test('score compares the AI with the player', () => {
    assert.equal(calculateScore(18, 18), 100);
    assert.equal(calculateScore(18, 36), 50);
    assert.equal(calculateScore(20, 10), 200);
});

test('equal costs score 100 even when both are zero', () => {
    assert.equal(calculateScore(0, 0), 100);
});
