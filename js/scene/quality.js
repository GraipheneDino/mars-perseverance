import { STORAGE_KEYS } from '../config.js';
import { loadValue, saveValue } from '../core/storage.js';

/** Graphics settings, from fastest to sharpest. */
export const QUALITY_LEVELS = Object.freeze({
    low: { label: 'Low', maxPixelRatio: 1, shadowMapSize: 1024, scatteredRocks: 60 },
    medium: { label: 'Medium', maxPixelRatio: 1.5, shadowMapSize: 2048, scatteredRocks: 150 },
    high: { label: 'High', maxPixelRatio: 2, shadowMapSize: 2048, scatteredRocks: 250 }
});

/** Falls back to medium if the saved value is missing or invalid. */
export function resolveQualityId(savedId) {
    return Object.hasOwn(QUALITY_LEVELS, savedId) ? savedId : 'medium';
}

let qualityId = resolveQualityId(loadValue(STORAGE_KEYS.GRAPHICS_QUALITY, null));

export function getQualityId() {
    return qualityId;
}

export function getQuality() {
    return QUALITY_LEVELS[qualityId];
}

/** Saves the choice. The renderer only changes with applyQuality() in engine.js. */
export function setQuality(id) {
    qualityId = id;
    saveValue(STORAGE_KEYS.GRAPHICS_QUALITY, id);
}
