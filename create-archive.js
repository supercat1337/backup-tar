// @ts-check

import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { parseSize } from './src/utils.js';
import { createArchive } from './src/core.js';
import { mergeConfig, loadConfig } from './src/config.js';
import { printHelp } from './src/help.js';
import { resolve } from 'node:path';

/**
 * CLI Entry Point
 */
const isMainModule = process.argv[1] === fileURLToPath(import.meta.url);

if (isMainModule) {
    // Define expected arguments
    const options = {
        allowPositionals: true,
        args: process.argv.slice(2),
        options: {
            help: { type: 'boolean', short: 'h', description: 'Show this help message' },
            config: {
                type: 'string',
                short: 'c',
                description: 'Path to configuration file (JSON, default: .backuprc)',
            },
            include: {
                type: 'string',
                short: 'i',
                multiple: true,
                description: 'Include pattern (can be repeated)',
            },
            exclude: {
                type: 'string',
                short: 'e',
                multiple: true,
                description: 'Exclude pattern (can be repeated)',
            },
            'no-gzip': {
                type: 'boolean',
                description: 'Disable Gzip compression (use with --zstd or no compression)',
            },
            zstd: {
                type: 'boolean',
                description: 'Use Zstandard compression (mutually exclusive with gzip)',
            },
            'zstd-level': {
                type: 'string',
                description: 'Zstd compression level (1-22, default: 3)',
            },
            follow: { type: 'boolean', short: 'f', description: 'Follow symbolic links' },
            'allow-empty': { type: 'boolean', description: 'Allow archiving empty directories' },
            'max-size': {
                type: 'string',
                description: 'Skip files larger than this size (e.g., "10M", "1G")',
            },
            quiet: {
                type: 'boolean',
                short: 'q',
                description: 'Suppress informational output (errors still shown)',
            },
            json: { type: 'boolean', description: 'Output result as JSON (implies --quiet)' },
        },
    };

    let values, positionals;
    try {
        const parsed = parseArgs(options);
        values = parsed.values;
        positionals = parsed.positionals;
    } catch (e) {
        let err = e instanceof Error ? e : new Error(String(e));
        console.error('❌ Invalid arguments:', err.message);
        printHelp();
        process.exit(1);
    }

    // Show help if requested or missing required positional arguments
    if (values.help || positionals.length < 2) {
        printHelp();
        process.exit(values.help ? 0 : 1);
    }

    const [input, output] = positionals;

    try {
        if (typeof values['max-size'] == 'string') {
            values['max-size'] = parseSize(values['max-size']);
        }
    } catch (e) {
        let err = e instanceof Error ? e : new Error(String(e));
        console.error(`❌ ${err.message}`);
        process.exit(1);
    }

    // Load configuration file if provided or if default exists
    let config = {};
    const configPath = typeof values.config === 'string' ? values.config : '.backuprc';
    try {
        config = await loadConfig(configPath);
        if (!values.quiet && !values.json)
            console.log(`📄 Loaded configuration from ${configPath}`);
    } catch (e) {
        let err = e instanceof Error ? e : new Error(String(e));
        if (values.config) {
            // If config was explicitly provided, error is fatal
            console.error(`❌ ${err.message}`);
            process.exit(1);
        }
        // Otherwise, silently ignore missing default config
    }

    // Merge CLI with config (CLI takes precedence)
    const merged = mergeConfig(values, config);

    // Configure logger based on quiet/json flags
    const isQuiet = values.quiet || values.json; // json implies quiet for stdout logs
    const logger = {
        log: isQuiet ? () => {} : console.log,
        info: isQuiet ? () => {} : console.info,
        warn: isQuiet ? () => {} : console.warn,
        error: console.error, // errors always go to stderr
    };

    // Validate output file extension against compression mode
    if (merged.gzip && !output.endsWith('.tar.gz')) {
        logger.warn(`⚠️  Output file does not end with .tar.gz, but Gzip compression is enabled.`);
    } else if (merged.zstd && !output.endsWith('.tar.zst')) {
        logger.warn(`⚠️  Output file does not end with .tar.zst, but Zstd compression is enabled.`);
    } else if (!merged.gzip && !merged.zstd && !output.endsWith('.tar')) {
        logger.warn(`⚠️  Output file does not end with .tar, but compression is disabled.`);
    }

    // Build options for createArchive
    const archiveOptions = {
        include: merged.include,
        exclude: merged.exclude,
        gzip: merged.gzip,
        zstd: merged.zstd,
        zstdLevel: merged.zstdLevel,
        follow: merged.follow,
        allowEmpty: merged.allowEmpty,
        maxFileSize: merged.maxFileSize,
        logger: logger,
    };

    // If no include/exclude patterns were provided, use sensible defaults for exclude
    if (archiveOptions.include.length === 0 && archiveOptions.exclude.length === 0) {
        if (!isQuiet) console.log('ℹ️ Using default exclude patterns (use --exclude to override)');
    }

    // Run the archive creation
    createArchive(input, output, archiveOptions)
        .then(result => {
            if (values.json) {
                const outputJson = {
                    success: true,
                    input: resolve(process.cwd(), input),
                    inputRaw: input,
                    output: result.outputPath,
                    size: result.size,
                    timestamp: new Date().toISOString(),
                };
                console.log(JSON.stringify(outputJson, null, 2));
            }
            process.exit(0);
        })
        .catch(err => {
            if (values.json) {
                const errorJson = {
                    success: false,
                    error: err.message,
                    stack: err.stack,
                };
                // Output JSON to stdout even on error, so the caller can parse it
                process.stdout.write(JSON.stringify(errorJson, null, 2) + '\n');
            } else {
                logger.error('Fatal error:', err);
            }
            process.exit(1);
        });
}
