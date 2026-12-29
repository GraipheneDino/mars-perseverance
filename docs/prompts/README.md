# Making the game realistic: one prompt per phase

| Phase | What changes on screen | Needs |
|---|---|---|
| [1. Foundations](phase-1-foundations.md) | Softer, film-like colors. A graphics setting. | – |
| [2. Light](phase-2-light.md) | A dusty Martian sky that lights everything, and more natural terrain colors. | 1 |
| [3. Ground](phase-3-ground.md) | Real ground instead of boxes, scanned rocks, the hills of Jezero. The biggest change. | 1, 2 |
| [4. Rover](phase-4-rover.md) | NASA's Perseverance with turning wheels, tracks and dust. | 1, 2, 3 |
| [5. Finish](phase-5-finish.md) | Route painted on the ground, better pickups, sound, credits. | 1 to 4 |

## How to use them

Start a **new** Claude Code session in this folder for each phase, and type:

```
Do the phase described in @docs/prompts/phase-1-foundations.md
```

Play the result, commit it if you like it, then start the next phase in another new session. The
game works after every phase, so you can stop at any point. After phase 5, delete `docs/prompts/`.

## What is in this folder

- `rules.md`: rules shared by all phases. Every prompt tells Claude to read it first.
- `code/`: code from a trial, tested and ready to copy. Phase 3 moved the finished textures and models to `assets/`.
- `images/`: screenshots of that trial. They show the look to aim for.

![Trial: the board](images/target-board.jpg)
![Trial: the horizon](images/target-horizon.jpg)
