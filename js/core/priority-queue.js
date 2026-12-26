function isBefore(a, b) {
    return a.priority < b.priority || (a.priority === b.priority && a.order < b.order);
}

/** Min-priority queue (binary heap). Entries with equal priority leave in insertion order. */
export class PriorityQueue {
    #heap = [];
    #insertions = 0;

    get size() {
        return this.#heap.length;
    }

    enqueue(element, priority) {
        const heap = this.#heap;
        const entry = { element, priority, order: this.#insertions++ };

        let index = heap.length;
        while (index > 0) {
            const parent = (index - 1) >> 1;
            if (!isBefore(entry, heap[parent])) break;
            heap[index] = heap[parent];
            index = parent;
        }
        heap[index] = entry;
    }

    dequeue() {
        const heap = this.#heap;
        if (heap.length === 0) return undefined;

        const first = heap[0];
        const last = heap.pop();
        if (heap.length === 0) return first.element;

        let index = 0;
        for (;;) {
            let child = 2 * index + 1;
            if (child >= heap.length) break;
            if (child + 1 < heap.length && isBefore(heap[child + 1], heap[child])) child++;
            if (!isBefore(heap[child], last)) break;
            heap[index] = heap[child];
            index = child;
        }
        heap[index] = last;
        return first.element;
    }
}
