import { closeModal, getElement, openModal } from './dom.js';

const modal = getElement('credits-modal');
const openButton = getElement('btn-open-credits');
const closeButton = getElement('btn-close-credits');

function close() {
    if (modal.classList.contains('hidden')) return;
    closeModal(modal);
    openButton.focus();
}

export function initCredits() {
    openButton.addEventListener('click', () => {
        openModal(modal);
        closeButton.focus();
    });
    closeButton.addEventListener('click', close);
    window.addEventListener('keydown', ({ key }) => {
        if (key === 'Escape') close();
    });
}
