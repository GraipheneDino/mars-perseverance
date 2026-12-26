import { STORAGE_KEYS } from '../config.js';
import { loadValue, saveValue } from '../core/storage.js';
import { createTimerGroup } from '../core/timer-group.js';
import { ROVER_SKINS } from '../data/rover-skins.js';
import { clearGarageRover, showGarageRover } from '../scene/garage-view.js';
import { getElement } from './dom.js';
import { navigateTo, registerView } from './router.js';

const CONFIRMATION_MS = 1000;
const EQUIPPED_CLASSES = ['bg-[#1f2833]', 'text-slate-500'];
const CONFIRMED_CLASSES = ['border-[#66fcf1]', 'text-[#66fcf1]'];

const carousel = getElement('garage-skin-carousel');
const equipButton = getElement('btn-equip-skin');
const timers = createTimerGroup();

const savedSkinId = loadValue(STORAGE_KEYS.ROVER_SKIN, 0);
let equippedSkinId = ROVER_SKINS[savedSkinId] ? savedSkinId : 0;
let previewedSkinId = equippedSkinId;

export function getEquippedSkin() {
    return equippedSkinId;
}

function createSkinButton({ id, name }) {
    const isSelected = id === previewedSkinId;
    const isEquipped = id === equippedSkinId;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = `min-w-[120px] md:min-w-[150px] p-3 rounded border ${isSelected ? 'border-[#fce81a] bg-[#fce81a]/20' : 'border-[#1f2833] bg-[#0b0c10]'} flex flex-col items-center justify-between gap-2 transition shrink-0 h-24`;
    button.innerHTML = `
        <span class="font-bold text-xs md:text-sm text-white uppercase text-center">${name}</span>
        <span class="text-[9px] bg-[#66fcf1] text-black px-2 py-0.5 rounded font-bold uppercase ${isEquipped ? '' : 'invisible'}">Equipped</span>
    `;
    button.addEventListener('click', () => previewSkin(id));
    return button;
}

function render() {
    const isEquipped = previewedSkinId === equippedSkinId;
    const { name, desc } = ROVER_SKINS[previewedSkinId];

    carousel.replaceChildren(...ROVER_SKINS.map(createSkinButton));
    getElement('garage-skin-name').textContent = name;
    getElement('garage-skin-desc').textContent = desc;

    equipButton.textContent = isEquipped ? 'EQUIPPED' : 'EQUIP LOADOUT';
    equipButton.disabled = isEquipped;
    equipButton.classList.toggle('cyber-btn', !isEquipped);
    EQUIPPED_CLASSES.forEach((className) => equipButton.classList.toggle(className, isEquipped));
    equipButton.classList.remove(...CONFIRMED_CLASSES);
}

function previewSkin(id) {
    timers.clear();
    previewedSkinId = id;
    render();
    showGarageRover(id);
}

function equipPreviewedSkin() {
    equippedSkinId = previewedSkinId;
    saveValue(STORAGE_KEYS.ROVER_SKIN, equippedSkinId);
    render();

    // Briefly confirm before settling on the regular "equipped" state.
    equipButton.textContent = 'LOADOUT SECURED';
    equipButton.classList.remove(...EQUIPPED_CLASSES);
    equipButton.classList.add(...CONFIRMED_CLASSES);
    timers.schedule(render, CONFIRMATION_MS);
}

export function initGarage() {
    registerView('garage', {
        element: getElement('view-garage'),
        onEnter: () => previewSkin(equippedSkinId),
        onLeave: () => {
            timers.clear();
            clearGarageRover();
        }
    });
    equipButton.addEventListener('click', equipPreviewedSkin);
    getElement('btn-close-garage').addEventListener('click', () => navigateTo('missions'));
}
