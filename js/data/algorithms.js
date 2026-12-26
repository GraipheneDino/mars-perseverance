/** Names shown in the score modal. */
export const ALGORITHM_NAMES = {
    astar: 'A* Heuristic',
    dijkstra: 'Dijkstra Protocol',
    greedy: 'Greedy BFS',
    bfs: 'Breadth-First',
    dfs: 'Depth-First',
    random: 'Random Search'
};

/** Data Archives articles. `desc` is trusted, static HTML. */
export const ALGORITHM_ARTICLES = {
    'astar': {
        title: 'A* (A-Star) Heuristic Search',
        desc: 'A* is the industry standard for pathfinding in games and GPS systems. It evaluates nodes by combining two metrics: <br><br><b>1. G-Cost:</b> The actual energy/distance spent to reach a tile from the start.<br><b>2. H-Cost (Heuristic):</b> An estimated distance from the tile to the target (often ignoring obstacles).<br><br>By calculating <b>F = G + H</b>, A* actively prioritizes paths that head <i>towards</i> the goal. This "homing" behavior prevents it from wasting time searching backwards, making it drastically faster than Dijkstra while still guaranteeing the optimal, lowest-cost route.',
        color: '#fce81a'
    },
    'dijkstra': {
        title: 'Dijkstra\'s Protocol',
        desc: 'Dijkstra\'s Algorithm guarantees finding the absolute best, most energy-efficient route. It perfectly calculates the accumulated penalties of rough terrain, ensuring the Rover avoids deep sand if a smoother detour exists.<br><br>However, Dijkstra operates <b>blindly</b>. It has no "Heuristic" (H-cost = 0). It behaves like water flooding a room, radiating outward in all directions equally. It explores every possible low-cost tile until the expanding wave finally crashes into the destination. It is perfectly accurate, but highly inefficient and computationally expensive compared to A*.',
        color: '#66fcf1'
    },
    'greedy': {
        title: 'Greedy Best-First Search',
        desc: 'Greedy Best-First Search is a hyper-aggressive speedrunner. Unlike A*, which balances terrain cost with the distance to the goal, Greedy BFS looks <b>ONLY</b> at the distance to the goal (the Heuristic). It completely ignores craters and deep sand, prioritizing moving physically closer to the target.<br><br>While it is incredibly fast and memory-efficient, it often gets hilariously trapped in U-shaped boulder walls and will gladly drive through the worst possible terrain if it thinks it\'s taking a shortcut.',
        color: '#ffaa00'
    },
    'bfs': {
        title: 'Breadth-First Search (BFS)',
        desc: 'Breadth-First Search radiates outward equally in all directions, but with a massive flaw for Mars navigation: <b>It ignores terrain costs.</b><br><br>BFS only counts the number of "steps" (tiles) taken. It uses a First-In, First-Out (FIFO) queue to explore the map layer by layer, guaranteeing the path with the fewest number of tiles.<br><br>Because it treats smooth crust (1) and deep sand (5) as identical, BFS will confidently route the Rover straight through a hazardous sand trap if it saves even a single step, resulting in catastrophic battery drain.',
        color: '#ff3333'
    },
    'dfs': {
        title: 'Depth-First Search (DFS)',
        desc: 'Depth-First Search is a reckless, blind explorer. Instead of expanding outward in a logical wave, it picks a single direction and dives as deep as possible down that path. It only stops when it hits a dead end, at which point it backtracks just enough to try the next available turn.<br><br>DFS uses a Last-In, First-Out (LIFO) stack that can stay small, although it must still remember the tiles it has visited. However, it is completely blind to terrain costs, step counts, AND the flag\'s location. It simply takes the first path it stumbles upon, often resulting in absurd, maze-like detours.',
        color: '#ff33aa'
    },
    'random': {
        title: 'Random Search (Malfunction)',
        desc: 'Random Search is a simulation of complete sensor malfunction. It assigns random priority values to every node it discovers, effectively stumbling blindly around the Martian surface.<br><br>It will stumble upon the flag eventually, but the route is usually inefficient. Watch it wander aimlessly across the grid. This demonstrates why heuristics and cost evaluations are so critical in robotic pathfinding!',
        color: '#8b5cf6'
    }
};
