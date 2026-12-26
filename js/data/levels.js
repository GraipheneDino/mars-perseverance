/**
 * Campaign levels, in play order.
 *
 * Grid values are terrain costs (see TERRAIN in config.js):
 * 1 = crust, 3 = crater, 5 = sand, 999 = boulder (impassable).
 * `waypoint` is the mandatory Science Core; `batteries` are optional pickups.
 */
export const LEVELS = [
    {
        id: 1, title: "Sector 1: The Landing Site", desc: "Basic navigation. Avoid the dusty craters.",
        passkey: "", unlocks: "CRATER",
        grid: [
            [1, 1, 1, 1, 1, 1, 1, 1, 3, 3],
            [1, 1, 1, 5, 5, 1, 1, 1, 3, 1],
            [1, 1, 5, 5, 5, 1, 1, 1, 1, 1],
            [1, 1, 1, 5, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 3, 3, 1, 1],
            [3, 3, 1, 1, 1, 1, 3, 5, 5, 1],
            [3, 1, 1, 3, 3, 1, 1, 5, 5, 1],
            [1, 1, 1, 3, 3, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
        ], start: {r: 0, c: 0}, end: {r: 9, c: 9}
    },
    {
        id: 2, title: "Sector 2: Crater Valley", desc: "A massive impact zone blocks the direct route.",
        passkey: "CRATER", unlocks: "BATTERY",
        grid: [
            [1, 1, 3, 3, 3, 5, 5, 5, 5, 5],
            [1, 1, 3, 1, 1, 1, 1, 3, 3, 5],
            [1, 3, 3, 1, 5, 5, 1, 1, 3, 5],
            [1, 3, 1, 1, 5, 5, 5, 1, 3, 3],
            [1, 1, 1, 5, 5, 1, 5, 1, 1, 1],
            [5, 5, 1, 5, 1, 1, 5, 5, 5, 1],
            [5, 3, 1, 1, 1, 3, 3, 1, 5, 1],
            [5, 3, 3, 3, 3, 3, 1, 1, 1, 1],
            [5, 5, 5, 5, 1, 1, 1, 3, 3, 1],
            [5, 5, 5, 5, 1, 1, 1, 3, 3, 1]
        ], start: {r: 0, c: 0}, end: {r: 9, c: 9}
    },
    {
        id: 3, title: "Sector 3: The Dune Sea", desc: "Hazardous deep sand everywhere. Is the battery worth the detour?",
        passkey: "BATTERY", unlocks: "CORE",
        batteries: [{r: 1, c: 8}],
        grid: [
            [1, 3, 3, 5, 5, 5, 5, 5, 3, 3],
            [1, 1, 3, 3, 5, 1, 1, 5, 1, 3],
            [5, 1, 1, 3, 5, 1, 1, 1, 5, 3],
            [5, 5, 1, 1, 5, 5, 5, 1, 5, 3],
            [5, 5, 5, 1, 1, 1, 5, 1, 5, 1],
            [5, 5, 5, 5, 5, 1, 5, 1, 5, 1],
            [5, 1, 1, 1, 1, 1, 5, 1, 5, 1],
            [5, 1, 5, 5, 5, 5, 5, 1, 1, 1],
            [5, 1, 5, 1, 1, 1, 1, 1, 5, 5],
            [5, 1, 1, 1, 3, 3, 3, 1, 1, 1]
        ], start: {r: 0, c: 0}, end: {r: 9, c: 9}
    },
    {
        id: 4, title: "Sector 4: The Labyrinth", desc: "A maze of sand traps. You MUST collect the Science Core.",
        passkey: "CORE", unlocks: "MONS",
        waypoint: {r: 1, c: 8},
        grid: [
            [1, 3, 5, 5, 5, 5, 5, 5, 5, 5],
            [1, 3, 3, 1, 1, 1, 1, 3, 1, 5],
            [5, 5, 3, 5, 5, 5, 5, 5, 1, 5],
            [5, 1, 1, 1, 1, 3, 1, 5, 1, 5],
            [5, 1, 5, 5, 5, 5, 1, 5, 1, 5],
            [5, 1, 5, 1, 1, 5, 1, 5, 1, 5],
            [5, 1, 5, 1, 3, 5, 1, 5, 1, 5],
            [5, 1, 5, 1, 1, 1, 1, 5, 3, 5],
            [5, 1, 5, 5, 5, 5, 5, 5, 3, 5],
            [5, 1, 1, 1, 1, 1, 1, 1, 3, 1]
        ], start: {r: 0, c: 0}, end: {r: 9, c: 9}
    },
    {
        id: 5, title: "Sector 5: Olympus Mons Ascent", desc: "A true puzzle. Requires hitting the core and utilizing batteries.",
        passkey: "MONS", unlocks: "GORGE",
        waypoint: {r: 7, c: 3}, batteries: [{r: 2, c: 1}, {r: 5, c: 7}],
        grid: [
            [1, 3, 3, 5, 5, 5, 5, 5, 5, 5],
            [1, 1, 3, 5, 1, 1, 1, 1, 3, 5],
            [5, 1, 3, 3, 1, 5, 5, 1, 3, 5],
            [5, 1, 1, 5, 1, 5, 5, 1, 1, 5],
            [5, 5, 1, 5, 1, 5, 5, 5, 1, 5],
            [5, 1, 1, 1, 1, 5, 1, 1, 1, 5],
            [5, 1, 5, 5, 5, 5, 1, 5, 5, 5],
            [5, 1, 1, 1, 1, 3, 1, 1, 3, 5],
            [5, 5, 5, 5, 1, 3, 5, 1, 3, 1],
            [5, 5, 5, 5, 1, 1, 5, 1, 1, 1]
        ], start: {r: 0, c: 0}, end: {r: 9, c: 9}
    },
    {
        id: 6, title: "Sector 6: Winding Canyon", desc: "A tricky gorge with mixed terrain. Less obvious paths.",
        passkey: "GORGE", unlocks: "PRIME",
        grid: [
            [1, 1, 3, 3, 5, 5, 3, 3, 1, 1],
            [1, 3, 1, 1, 3, 5, 5, 3, 1, 1],
            [3, 5, 3, 1, 1, 3, 1, 1, 3, 3],
            [3, 5, 5, 3, 1, 1, 3, 1, 1, 5],
            [1, 3, 3, 5, 3, 1, 5, 3, 1, 5],
            [1, 1, 1, 3, 1, 1, 5, 3, 1, 3],
            [3, 1, 3, 1, 1, 3, 3, 1, 1, 3],
            [5, 3, 5, 3, 3, 5, 1, 1, 1, 1],
            [5, 1, 1, 1, 1, 1, 1, 3, 1, 1],
            [5, 3, 3, 3, 1, 1, 3, 3, 1, 1]
        ], start: {r: 0, c: 0}, end: {r: 9, c: 9}
    },
    {
        id: 7, title: "Sector 7: Ares Prime", desc: "The ultimate test of routing intuition.",
        passkey: "PRIME", unlocks: "SANDBOX",
        waypoint: {r: 8, c: 1}, batteries: [{r: 1, c: 3}, {r: 4, c: 7}, {r: 8, c: 8}],
        grid: [
            [1, 3, 3, 3, 3, 3, 5, 3, 3, 5],
            [3, 1, 3, 1, 1, 3, 3, 5, 3, 5],
            [5, 3, 3, 3, 1, 3, 3, 1, 1, 5],
            [3, 1, 1, 1, 1, 3, 5, 1, 3, 3],
            [3, 1, 3, 3, 3, 3, 1, 1, 3, 5],
            [3, 1, 3, 1, 3, 3, 1, 3, 3, 3],
            [3, 3, 3, 1, 1, 3, 1, 3, 5, 5],
            [5, 3, 3, 3, 3, 3, 1, 3, 3, 3],
            [5, 5, 3, 3, 5, 3, 3, 3, 1, 1],
            [5, 5, 5, 5, 3, 3, 3, 3, 3, 1]
        ], start: {r: 0, c: 0}, end: {r: 9, c: 9}
    },
    {
        id: 8, title: "Sector 8: The Sandbox", desc: "A mix of heavy craters and deep sand. Optimize your turns.",
        passkey: "SANDBOX", unlocks: "BRIDGES",
        batteries: [{r: 2, c: 2}, {r: 7, c: 7}],
        grid: [
            [1, 3, 5, 3, 3, 5, 3, 3, 3, 5],
            [3, 3, 3, 1, 1, 3, 3, 5, 3, 3],
            [3, 5, 1, 1, 1, 3, 5, 3, 3, 5],
            [1, 3, 1, 3, 1, 3, 3, 1, 3, 5],
            [1, 3, 1, 3, 1, 3, 3, 1, 5, 5],
            [1, 3, 1, 3, 3, 5, 3, 1, 3, 3],
            [1, 3, 1, 3, 3, 3, 3, 1, 3, 5],
            [5, 3, 3, 3, 5, 3, 3, 1, 3, 5],
            [5, 5, 3, 3, 3, 3, 3, 1, 3, 1],
            [5, 5, 5, 3, 3, 3, 3, 3, 3, 1]
        ], start: {r: 0, c: 0}, end: {r: 9, c: 9}
    },
    {
        id: 9, title: "Sector 9: The Twin Bridges", desc: "Multiple overlapping paths with hidden efficiencies.",
        passkey: "BRIDGES", unlocks: "DEEPTREK",
        waypoint: {r: 4, c: 5},
        grid: [
            [1, 1, 3, 3, 3, 1, 1, 1, 3, 5],
            [3, 1, 3, 5, 3, 1, 3, 1, 3, 5],
            [5, 3, 3, 1, 1, 1, 5, 1, 3, 5],
            [5, 5, 3, 1, 3, 3, 3, 1, 3, 3],
            [3, 1, 1, 1, 1, 1, 3, 1, 3, 3],
            [3, 1, 3, 5, 3, 1, 3, 1, 1, 3],
            [3, 1, 3, 1, 1, 1, 3, 3, 1, 3],
            [5, 1, 3, 1, 3, 5, 3, 1, 1, 3],
            [5, 1, 1, 1, 3, 5, 3, 1, 1, 1],
            [5, 5, 3, 3, 3, 3, 3, 3, 3, 1]
        ], start: {r: 0, c: 0}, end: {r: 9, c: 9}
    },
    {
        id: 10, title: "Sector 10: Deep Trek", desc: "Unforgiving terrain requiring perfect routing.",
        passkey: "DEEPTREK", unlocks: "BARRICADE",
        batteries: [{r: 0, c: 9}, {r: 9, c: 0}],
        grid: [
            [1, 3, 3, 3, 3, 3, 5, 3, 3, 1],
            [3, 1, 3, 1, 1, 3, 3, 5, 3, 5],
            [5, 3, 3, 3, 1, 3, 3, 1, 1, 5],
            [3, 1, 1, 1, 1, 3, 5, 1, 3, 3],
            [3, 1, 3, 3, 3, 3, 1, 1, 3, 5],
            [3, 1, 3, 1, 3, 3, 1, 3, 3, 3],
            [3, 3, 3, 1, 1, 3, 1, 3, 5, 5],
            [5, 3, 3, 3, 3, 3, 1, 3, 3, 3],
            [1, 5, 3, 3, 5, 3, 3, 3, 1, 1],
            [5, 5, 5, 5, 3, 3, 3, 3, 3, 1]
        ], start: {r: 0, c: 0}, end: {r: 9, c: 9}
    },
    {
        id: 11, title: "Sector 11: The Barricade", desc: "Impassable Boulders force creative routing.",
        passkey: "BARRICADE", unlocks: "SPIRAL",
        waypoint: {r: 8, c: 8},
        grid: [
            [1, 1, 1, 999, 1, 1, 1, 5, 5, 5],
            [1, 3, 1, 999, 1, 3, 1, 999, 999, 5],
            [1, 3, 1, 999, 1, 3, 1, 999, 1, 1],
            [1, 3, 1, 999, 1, 3, 1, 999, 1, 3],
            [1, 1, 1, 1, 1, 3, 1, 999, 1, 1],
            [999, 999, 999, 999, 999, 3, 1, 999, 5, 1],
            [1, 1, 1, 1, 1, 1, 1, 999, 5, 1],
            [1, 3, 3, 3, 3, 3, 3, 999, 1, 1],
            [1, 999, 999, 999, 999, 999, 999, 999, 1, 3],
            [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
        ], start: {r: 0, c: 0}, end: {r: 9, c: 9}
    },
    {
        id: 12, title: "Sector 12: The Spiral", desc: "Navigate the winding walls carefully.",
        passkey: "SPIRAL", unlocks: "POWER",
        batteries: [{r: 4, c: 4}],
        grid: [
            [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
            [1, 999, 999, 999, 999, 999, 999, 999, 999, 1],
            [1, 999, 1, 1, 1, 1, 1, 1, 999, 1],
            [1, 999, 1, 999, 999, 999, 999, 1, 999, 1],
            [1, 999, 1, 999, 1, 1, 999, 1, 999, 1],
            [1, 999, 1, 999, 1, 999, 999, 1, 999, 1],
            [1, 999, 1, 999, 1, 1, 1, 1, 999, 1],
            [1, 999, 1, 999, 999, 999, 999, 999, 999, 1],
            [1, 999, 1, 1, 1, 1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
        ], start: {r: 0, c: 0}, end: {r: 9, c: 9}
    },
    {
        id: 13, title: "Sector 13: Power Grid", desc: "Energy deposits scattered in deep sand.",
        passkey: "POWER", unlocks: "GAUNTLET",
        batteries: [{r: 2, c: 2}, {r: 2, c: 7}, {r: 7, c: 2}], waypoint: {r: 1, c: 5},
        grid: [
            [1, 3, 5, 5, 5, 5, 5, 5, 3, 1],
            [3, 5, 1, 1, 5, 5, 1, 1, 5, 3],
            [5, 1, 1, 1, 5, 5, 1, 1, 1, 5],
            [5, 1, 1, 5, 5, 5, 5, 1, 1, 5],
            [5, 5, 5, 5, 999, 999, 5, 5, 5, 5],
            [5, 5, 5, 5, 999, 999, 5, 5, 5, 5],
            [5, 1, 1, 5, 5, 5, 5, 1, 1, 5],
            [5, 1, 1, 1, 5, 5, 1, 1, 1, 5],
            [3, 5, 1, 1, 5, 5, 1, 1, 5, 3],
            [1, 3, 5, 5, 5, 5, 5, 5, 3, 1]
        ], start: {r: 0, c: 0}, end: {r: 9, c: 9}
    },
    {
        id: 14, title: "Sector 14: The Gauntlet", desc: "A heavily restricted bottleneck.",
        passkey: "GAUNTLET", unlocks: "JEZERO",
        waypoint: {r: 4, c: 4},
        grid: [
            [1, 999, 1, 1, 1, 1, 1, 999, 1, 1],
            [1, 999, 1, 999, 999, 999, 1, 999, 1, 999],
            [1, 1, 1, 1, 1, 999, 1, 1, 1, 1],
            [999, 999, 999, 999, 1, 999, 999, 999, 999, 1],
            [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
            [1, 999, 999, 999, 999, 1, 999, 999, 999, 999],
            [1, 1, 1, 1, 999, 1, 1, 1, 1, 1],
            [999, 1, 999, 1, 999, 999, 999, 1, 999, 1],
            [1, 1, 999, 1, 1, 1, 1, 1, 999, 1],
            [1, 999, 1, 1, 999, 1, 999, 1, 1, 1]
        ], start: {r: 0, c: 0}, end: {r: 9, c: 9}
    },
    {
        id: 15, title: "Sector 15: Jezero Crater", desc: "The final frontier. Complex terrain and mandatory targets.",
        passkey: "JEZERO", unlocks: "NONE",
        waypoint: {r: 2, c: 6}, batteries: [{r: 8, c: 2}, {r: 6, c: 8}],
        grid: [
            [1, 3, 5, 5, 5, 5, 5, 5, 3, 1],
            [3, 5, 3, 1, 999, 1, 3, 5, 3, 5],
            [5, 1, 1, 1, 999, 1, 1, 1, 5, 5],
            [5, 1, 999, 999, 999, 999, 999, 1, 5, 5],
            [5, 1, 1, 1, 1, 1, 999, 1, 1, 5],
            [5, 5, 1, 999, 999, 1, 999, 999, 1, 5],
            [5, 5, 1, 999, 3, 1, 1, 1, 1, 5],
            [5, 3, 1, 999, 3, 3, 1, 999, 1, 3],
            [3, 5, 1, 1, 1, 1, 1, 999, 3, 3],
            [1, 3, 5, 5, 5, 5, 5, 5, 3, 1]
        ], start: {r: 0, c: 0}, end: {r: 9, c: 9}
    }
];
