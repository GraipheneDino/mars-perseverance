import { getElement } from './dom.js';
import { navigateTo, onViewChange } from './router.js';

const buttons = {
    missions: getElement('nav-missions'),
    archives: getElement('nav-archives'),
    lab: getElement('nav-lab')
};

export function initNavigation() {
    Object.entries(buttons).forEach(([view, button]) => {
        button.addEventListener('click', () => navigateTo(view));
    });

    onViewChange((currentView) => {
        // The builder, game and garage have no button: they belong to Mission Control.
        const activeView = currentView in buttons ? currentView : 'missions';
        Object.entries(buttons).forEach(([view, button]) => {
            button.classList.toggle('active', view === activeView);
            if (view === activeView) button.setAttribute('aria-current', 'page');
            else button.removeAttribute('aria-current');
        });
    });
}
