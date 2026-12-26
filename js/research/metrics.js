/** Shown as shorter names than in the game, to fit tables and chart labels. */
export const ALGORITHM_LABELS = {
    astar: 'A*',
    dijkstra: 'Dijkstra',
    greedy: 'Greedy BFS',
    bfs: 'BFS',
    dfs: 'DFS',
    random: 'Random Search'
};

export const MAP_TYPE_LABELS = {
    open: 'Open plain',
    random: 'Random boulders',
    maze: 'Maze',
    dunes: 'Dune field',
    campaign: 'Campaign sectors'
};

/**
 * Measured values. `key` is the field of a benchmark record. Lower is better for all of them.
 * `isLog` marks metrics that grow with map size and never reach zero.
 */
export const METRICS = [
    { key: 'excessPct', label: 'Cost above optimal', unit: '%', digits: 1, isLog: false },
    { key: 'cost', label: 'Route cost', unit: '', digits: 0, isLog: false },
    { key: 'steps', label: 'Route length', unit: 'steps', digits: 0, isLog: false },
    { key: 'evaluated', label: 'Tiles evaluated', unit: 'tiles', digits: 0, isLog: true },
    { key: 'generated', label: 'Frontier insertions', unit: '', digits: 0, isLog: true },
    { key: 'peakFrontier', label: 'Peak frontier', unit: 'entries', digits: 0, isLog: true },
    { key: 'peakMemory', label: 'Peak memory', unit: 'records', digits: 0, isLog: true },
    { key: 'timeMs', label: 'Time', unit: 'ms', digits: 4, isLog: true }
];
