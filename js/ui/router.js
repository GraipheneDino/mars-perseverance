/** @typedef {'missions'|'archives'|'builder'|'game'|'garage'|'lab'} ViewName */

const views = new Map();
const changeListeners = [];
let currentView = null;

/**
 * @param {ViewName} name
 * @param {object} view
 * @param {HTMLElement} view.element Shown while the view is active, hidden otherwise.
 * @param {(params?: object) => void} [view.onEnter]
 * @param {() => void} [view.onLeave] Must release whatever the view started or displayed.
 */
export function registerView(name, view) {
    views.set(name, view);
}

/** Also runs onLeave and onEnter when navigating to the current view, e.g. to change level. */
export function navigateTo(name, params) {
    views.get(currentView)?.onLeave?.();
    currentView = name;
    document.body.dataset.view = name; // For view-specific styles
    views.forEach(({ element }, viewName) => element.classList.toggle('hidden', viewName !== name));
    views.get(name).onEnter?.(params);
    changeListeners.forEach((listener) => listener(name));
}

export function isCurrentView(name) {
    return currentView === name;
}

export function onViewChange(listener) {
    changeListeners.push(listener);
}
