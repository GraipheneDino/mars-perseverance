/**
 * Runs a benchmark from the command line and writes the same files as the Benchmark Lab.
 * Run with --help for the options.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { ALGORITHMS } from '../js/core/pathfinding.js';
import { MAP_TYPES, runBenchmark } from '../js/research/benchmark.js';
import { EXPORTS } from '../js/research/export.js';

const HELP = `Usage: npm run benchmark -- [options]

  --seed <text>         Same seed, same maps (default: 1)
  --algorithms <list>   ${ALGORITHMS.join(',')} (default: all)
  --maps <list>         ${MAP_TYPES.join(',')} (default: all)
  --sizes <list>        Side lengths of generated maps (default: 10,20,50)
  --boulders <list>     Percentages of boulders on random maps, 0 to 35 (default: 25)
  --count <number>      Generated maps per map type, size and boulder percentage (default: 30)
  --repeats <number>    Timed batches per algorithm and map, 0 = no timing (default: 5)
  --out <folder>        New folder for the results (default: results/<date and time>)
  --help                Show this text
`;

const { values: options } = parseArgs({
    options: {
        seed: { type: 'string', default: '1' },
        algorithms: { type: 'string', default: ALGORITHMS.join(',') },
        maps: { type: 'string', default: MAP_TYPES.join(',') },
        sizes: { type: 'string', default: '10,20,50' },
        boulders: { type: 'string', default: '25' },
        count: { type: 'string', default: '30' },
        repeats: { type: 'string', default: '5' },
        out: { type: 'string' },
        help: { type: 'boolean', default: false }
    }
});

function main() {
    if (options.help) {
        console.log(HELP);
        return;
    }

    const timestamp = new Date().toISOString().slice(0, 19).replaceAll(':', '-');
    const folder = path.resolve(options.out ?? path.join('results', timestamp));
    if (existsSync(folder)) throw new Error(`Folder already exists: ${folder}`);

    const run = runBenchmark({
        seed: options.seed,
        algorithms: options.algorithms.split(','),
        mapTypes: options.maps.split(','),
        sizes: options.sizes.split(',').map(Number),
        boulderPcts: options.boulders.split(',').map(Number),
        mapsPerCondition: Number(options.count),
        timingRepeats: Number(options.repeats)
    }, {
        environment: {
            runtime: `Node.js ${process.version}`,
            platform: `${process.platform} ${process.arch}`,
            processor: cpus()[0]?.model.trim(),
            logicalProcessors: cpus().length
        },
        onProgress: (done, total) => {
            if (process.stderr.isTTY) process.stderr.write(`\rMap ${done} of ${total}`);
        }
    });

    mkdirSync(folder, { recursive: true });
    for (const [name, createContent] of Object.entries(EXPORTS)) {
        writeFileSync(path.join(folder, name), createContent(run));
    }
    console.log(`\n${run.records.length} records in ${(run.durationMs / 1000).toFixed(1)} s, saved to ${folder}`);
}

try {
    main();
} catch (error) {
    console.error(`Error: ${error.message}`);
    process.exitCode = 1;
}
