import { isLevelUnlocked, unlockLevel } from '../core/progress.js';
import { LEVELS } from '../data/levels.js';
import { closeModal, getElement, openModal } from './dom.js';
import { renderMissions } from './missions.js';
import { showToast } from './toast.js';

const terminalModal = getElement('passkey-modal');
const passkeyInput = getElement('passkey-input');
const databaseModal = getElement('passcode-db-modal');

/** Sector 1 has no passkey: it is always unlocked. */
const protectedLevels = LEVELS.filter((level) => level.passkey);

function openTerminal() {
    openModal(terminalModal);
    passkeyInput.focus();
}

function closeTerminal() {
    closeModal(terminalModal);
    passkeyInput.value = '';
}

function submitPasskey() {
    const passkey = passkeyInput.value.trim().toUpperCase();
    const level = protectedLevels.find((candidate) => candidate.passkey === passkey);

    if (!level) {
        showToast('Invalid Passkey.');
        return;
    }
    if (isLevelUnlocked(level.id)) {
        showToast(`Sector ${level.id} is already unlocked.`);
        return;
    }

    unlockLevel(level.id);
    showToast(`Passkey Accepted! Sector ${level.id} unlocked.`, 'success');
    renderMissions();
    closeTerminal();
}

function renderDatabase() {
    getElement('passcode-list').innerHTML = protectedLevels.map(({ id, passkey }) => `
        <div class="flex justify-between items-center bg-[#0b0c10] border border-[#1f2833] p-3 rounded">
            <span class="text-slate-400 text-sm font-bold uppercase tracking-wider">Sector ${id}</span>
            <span class="text-[#fce81a] font-bold tracking-widest">${passkey}</span>
        </div>
    `).join('');
}

export function initPasskeys() {
    renderDatabase();

    getElement('btn-open-passkey').addEventListener('click', openTerminal);
    getElement('btn-cancel-passkey').addEventListener('click', closeTerminal);
    getElement('btn-submit-passkey').addEventListener('click', submitPasskey);

    passkeyInput.addEventListener('keydown', ({ key }) => {
        if (key === 'Enter') submitPasskey();
    });
    window.addEventListener('keydown', ({ key }) => {
        if (key !== 'Escape') return;
        closeTerminal();
        closeModal(databaseModal);
    });

    getElement('btn-open-passcode-db').addEventListener('click', () => openModal(databaseModal));
    getElement('btn-close-passcode-db').addEventListener('click', () => closeModal(databaseModal));
}
