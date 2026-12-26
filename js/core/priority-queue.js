/** Min-priority queue. Entries with equal priority leave in insertion order. */
export class PriorityQueue {
    #entries = [];

    get size() {
        return this.#entries.length;
    }

    enqueue(element, priority) {
        // Insert after every entry of equal or lower priority to keep ties first-in, first-out.
        let index = this.#entries.length;
        while (index > 0 && this.#entries[index - 1].priority > priority) index--;
        this.#entries.splice(index, 0, { element, priority });
    }

    dequeue() {
        return this.#entries.shift()?.element;
    }
}
