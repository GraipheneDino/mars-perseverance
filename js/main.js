import { initEngine } from './scene/engine.js';
import { initArchives } from './ui/archives.js';
import { initBuilder } from './ui/builder.js';
import { initCredits } from './ui/credits.js';
import { getElement } from './ui/dom.js';
import { initGame } from './ui/game.js';
import { initGarage } from './ui/garage.js';
import { initGraphicsSetting } from './ui/graphics-setting.js';
import { initLab } from './ui/lab.js';
import { initMissions } from './ui/missions.js';
import { initNavigation } from './ui/navigation.js';
import { initPasskeys } from './ui/passkeys.js';
import { navigateTo } from './ui/router.js';
import { initScoreModal } from './ui/score-modal.js';
import { initSoundSetting } from './ui/sound-setting.js';

const container = getElement('webgl-container');
if (!initEngine(container)) {
    // The 2D views still work without WebGL.
    container.append(getElement('webgl-error-template').content.cloneNode(true));
}

initNavigation();
initMissions();
initPasskeys();
initGarage();
initGraphicsSetting();
initSoundSetting();
initCredits();
initBuilder();
initArchives();
initLab();
initScoreModal();
initGame();

navigateTo('missions');
