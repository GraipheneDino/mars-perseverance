/** A set of timeouts that can be cancelled together, e.g. when the player leaves a view. */
export function createTimerGroup() {
    const ids = new Set();

    return {
        schedule(callback, delay) {
            const id = setTimeout(() => {
                ids.delete(id);
                callback();
            }, delay);
            ids.add(id);
        },
        clear() {
            ids.forEach(clearTimeout);
            ids.clear();
        }
    };
}
