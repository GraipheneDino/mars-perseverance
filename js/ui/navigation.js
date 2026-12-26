import { getElement } from './dom.js';
import { navigateTo, onViewChange } from './router.js';

const missionsButton = getElement('nav-missions');
const archivesButton = getElement('nav-archives');

function setActive(button, isActive) {
    button.classList.toggle('active', isActive);
    if (isActive) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
}

export function initNavigation() {
    missionsButton.addEventListener('click', () => navigateTo('missions'));
    archivesButton.addEventListener('click', () => navigateTo('archives'));

    onViewChange((name) => {
        // The builder, game and garage all belong to Mission Control.
        setActive(missionsButton, name !== 'archives');
        setActive(archivesButton, name === 'archives');
    });
}
