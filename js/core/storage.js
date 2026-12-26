/** Reads a JSON value from localStorage, or the fallback if it is missing, corrupt or blocked. */
export function loadValue(key, fallback) {
    try {
        return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
        return fallback;
    }
}

export function saveValue(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
        console.warn(`Could not save "${key}":`, error);
    }
}
