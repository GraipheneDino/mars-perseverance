/** Stored with research data. Raise it, here and in package.json, whenever results could change. */
export const APP_VERSION = '1.3.0';

/** Side length of the game's grids. The search engine itself accepts any size. */
export const GRID_SIZE = 10;

/** Terrain types. The value is the battery cost of driving onto the tile. Also in `engine/src/grid.rs`. */
export const TERRAIN = Object.freeze({
    CRUST: 1,
    CRATER: 3,
    SAND: 5,
    BOULDER: 999 // Impassable
});

export const TERRAIN_COLORS = Object.freeze({
    [TERRAIN.CRUST]: '#7d4a36',
    [TERRAIN.CRATER]: '#382923',
    [TERRAIN.SAND]: '#c8935f',
    [TERRAIN.BOULDER]: '#111111'
});

/** Battery drain refunded by each battery collected. Also in `engine/src/planner.rs`. */
export const BATTERY_BONUS = 10;

export const MAX_CUSTOM_BATTERIES = 3;

/** Efficiency, in percent, needed to unlock the next sector. */
export const PASSING_SCORE = 80;

/** Whether unlocked sectors and best scores are restored from localStorage on page load. */
export const RESTORE_PROGRESS = true;

export const STORAGE_KEYS = Object.freeze({
    BEST_SCORES: 'marsBestScores',
    GRAPHICS_QUALITY: 'marsGraphicsQuality',
    ROVER_SKIN: 'marsRoverSkin',
    SOUND: 'marsSound',
    UNLOCKED_LEVELS: 'marsUnlockedLevels'
});
