import { applyQuality, isWebGLAvailable } from '../scene/engine.js';
import { getQualityId, QUALITY_LEVELS, setQuality } from '../scene/quality.js';
import { getElement } from './dom.js';

export function initGraphicsSetting() {
    if (!isWebGLAvailable()) return; // Stays hidden: there is nothing to set.

    const select = getElement('graphics-quality');
    select.append(...Object.entries(QUALITY_LEVELS).map(([id, { label }]) => new Option(label, id)));
    select.value = getQualityId();
    select.addEventListener('change', () => {
        setQuality(select.value);
        applyQuality();
    });
    getElement('graphics-field').hidden = false;
}
