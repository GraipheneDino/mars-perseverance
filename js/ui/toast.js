import { getElement } from './dom.js';

const DURATION_MS = 3000;

const toast = getElement('message-toast');
let hideTimeout = null;

/** @param {'error'|'success'} [type] */
export function showToast(message, type = 'error') {
    clearTimeout(hideTimeout);
    toast.textContent = message;
    toast.classList.toggle('toast-success', type === 'success');
    toast.classList.remove('opacity-0');
    hideTimeout = setTimeout(() => toast.classList.add('opacity-0'), DURATION_MS);
}
