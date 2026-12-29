import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveQualityId } from '../js/scene/quality.js';

test('a saved graphics setting is kept, and anything else becomes medium', () => {
    assert.equal(resolveQualityId('low'), 'low');
    assert.equal(resolveQualityId('high'), 'high');
    for (const invalid of [null, undefined, 'ultra', 'toString', 2, {}]) {
        assert.equal(resolveQualityId(invalid), 'medium');
    }
});
