import { STORAGE_KEYS } from '../config.js';
import { loadValue, saveValue } from '../core/storage.js';
import { isWebGLAvailable } from '../scene/engine.js';
import { setSoundEnabled, setSoundPaused } from '../scene/sound.js';
import { getElement } from './dom.js';
import { isCurrentView, onViewChange } from './router.js';

const button = getElement('btn-sound');
let isOn = loadValue(STORAGE_KEYS.SOUND, false) === true;

function render() {
    button.setAttribute('aria-pressed', isOn);
    getElement('sound-icon').textContent = isOn ? '🔊' : '🔇';
}

/** The Lab measures time, so nothing else should run there. */
function updatePause() {
    setSoundPaused(document.hidden || isCurrentView('lab'));
}

export function initSoundSetting() {
    if (!isWebGLAvailable()) return; // Stays hidden: without the 3D view, there is nothing to hear.
    button.hidden = false;
    render();

    button.addEventListener('click', () => {
        isOn = !isOn;
        saveValue(STORAGE_KEYS.SOUND, isOn);
        render();
        setSoundEnabled(isOn);
    });
    onViewChange(updatePause);
    document.addEventListener('visibilitychange', updatePause);

    // Browsers allow sound only after an action, so a saved choice waits for the first one.
    const start = ({ target }) => {
        window.removeEventListener('pointerup', start);
        window.removeEventListener('keydown', start);
        if (isOn && !button.contains(target)) setSoundEnabled(true);
    };
    window.addEventListener('pointerup', start);
    window.addEventListener('keydown', start);
}
