import { compareCondition, getAvailableMetrics, getConditions, summarizeCondition } from './analysis.js';

/** @typedef {import('./analysis.js').Run} Run */

function formatCell(value) {
    const text = value === null || value === undefined ? '' : String(value);
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** Column names in the files are snake_case, as is usual for statistics software. */
function toColumnName(key) {
    return key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

/** RFC 4180 CSV. Missing values are empty cells. */
function toCsv(rows) {
    if (rows.length === 0) return '';
    const keys = Object.keys(rows[0]);
    const lines = [keys.map(toColumnName), ...rows.map((row) => keys.map((key) => row[key]))];
    return lines.map((cells) => `${cells.map(formatCell).join(',')}\r\n`).join('');
}

/** One row per combination of condition and metric, as produced by `analyze`. */
function analyzeAll(run, analyze) {
    return getConditions(run).flatMap((condition) => getAvailableMetrics(run).flatMap(({ key }) =>
        analyze(run, condition, key).map((row) => ({ runId: run.id, ...condition, metric: key, ...row }))));
}

/** One row per algorithm and map. */
export function createRecordsCsv(run) {
    return toCsv(run.records.map((record) => ({
        runId: run.id, appVersion: run.appVersion, seed: run.config.seed, ...record
    })));
}

export function createSummaryCsv(run) {
    return toCsv(analyzeAll(run, summarizeCondition));
}

export function createTestsCsv(run) {
    return toCsv(analyzeAll(run, compareCondition));
}

/** The complete run, including its config and environment. */
export function createRunJson(run) {
    return `${JSON.stringify(run, null, 2)}\n`;
}

/** Every export file by name. Functions, because the statistics take a moment to compute. */
export const EXPORTS = {
    'records.csv': createRecordsCsv,
    'summary.csv': createSummaryCsv,
    'tests.csv': createTestsCsv,
    'run.json': createRunJson
};
