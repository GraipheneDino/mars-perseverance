import { GRID_SIZE } from '../config.js';

/** Looks up an element that index.html must contain. */
export function getElement(id) {
    const element = document.getElementById(id);
    if (!element) throw new Error(`Missing element: #${id}`);
    return element;
}

export function openModal(modal) {
    modal.classList.replace('hidden', 'flex');
}

export function closeModal(modal) {
    modal.classList.replace('flex', 'hidden');
}

/**
 * Fills a container with one cell per grid tile.
 *
 * @param {HTMLElement} container
 * @param {string} className
 * @returns {HTMLElement[][]} The cells by row and column.
 */
export function createGridCells(container, className) {
    const cells = Array.from({ length: GRID_SIZE }, () =>
        Array.from({ length: GRID_SIZE }, () => {
            const cell = document.createElement('div');
            cell.className = className;
            return cell;
        })
    );
    container.replaceChildren(...cells.flat());
    return cells;
}
