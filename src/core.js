// @ts-check

import { stat, readdir, unlink } from 'node:fs/promises';
import { create as tarCreate } from 'tar';
import { glob } from 'glob';
import { minimatch } from 'minimatch';
import { resolve, isAbsolute, dirname, sep } from 'node:path';
import { mkdirSync } from 'node:fs';

/**
 * @typedef {Object} CreateArchiveOptions
 * @property {string[]} [include=[]] - Glob patterns to include (if empty, entire directory is taken).
 * @property {string[]} [exclude=[]] - Glob patterns to exclude.
 * @property {boolean} [gzip=true] - Apply Gzip compression (mutually exclusive with zstd).
 * @property {boolean|Object} [zstd=false] - Enable Zstandard compression (can be object with level).
 * @property {number} [zstdLevel=3] - Zstd compression level (1-22).
 * @property {boolean} [follow=false] - Follow symbolic links.
 * @property {Object} [tarOptions={}] - Additional overrides for tar.create().
 * @property {{log: Function, info: Function, warn: Function, error: Function}} [logger=console] - Logger instance.
 * @property {Object} [minimatchOptions={ dot: true, matchBase: true }] - Options for minimatch.
 * @property {boolean} [allowEmpty=false] - Allow archiving empty directories.
 * @property {number} [maxFileSize] - Skip files larger than this size (in bytes).
 */

/**
 * Creates a Gzipped TAR archive from a directory with inclusion/exclusion support.
 * @param {string} inputPath
 * @param {string} outputPath
 * @param {CreateArchiveOptions} [options={}]
 * @returns {Promise<{ outputPath: string, size: number }>} - Returns metadata (size in bytes)
 */
export async function createArchive(inputPath, outputPath, options = {}) {
    const {
        include = [],
        exclude = [],
        gzip = true,
        zstd = false,
        zstdLevel = 3,
        follow = false,
        tarOptions = {},
        logger = console,
        minimatchOptions = { dot: true, matchBase: true },
        allowEmpty = false,
        maxFileSize,
    } = options;

    const absoluteInputPath = isAbsolute(inputPath) ? inputPath : resolve(process.cwd(), inputPath);
    const absoluteOutputPath = isAbsolute(outputPath)
        ? outputPath
        : resolve(process.cwd(), outputPath);

    // Validate input directory
    try {
        const stats = await stat(absoluteInputPath);
        if (!stats.isDirectory()) {
            throw new Error(`Input path is not a directory: ${absoluteInputPath}`);
        }
        if (!allowEmpty && include.length === 0) {
            const files = await readdir(absoluteInputPath);
            if (files.length === 0) {
                throw new Error(`Input directory is empty: ${absoluteInputPath}`);
            }
        }
    } catch (err) {
        logger.error('Input path validation failed:', err);
        throw err;
    }

    // Ensure output directory exists
    try {
        mkdirSync(dirname(absoluteOutputPath), { recursive: true });
    } catch (err) {
        logger.error('Failed to prepare output directory:', err);
        throw err;
    }

    logger.log(`📦 Archiving from: ${absoluteInputPath}`);
    if (include.length) {
        logger.log(`🔍 Including patterns: ${include.join(', ')}`);
    }
    if (exclude.length) {
        logger.log(`🚫 Excluding patterns: ${exclude.join(', ')}`);
    }
    if (maxFileSize) {
        logger.log(`📏 Skipping files larger than ${maxFileSize} bytes`);
    }

    // Determine the list of entries to archive
    let entries;
    if (include.length > 0) {
        // Use glob to find all files matching include patterns
        entries = await glob(include, {
            cwd: absoluteInputPath,
            nodir: true, // We only want files; directories will be added implicitly by tar
            absolute: false,
            follow,
        });
        if (entries.length === 0) {
            throw new Error('No files found matching include patterns.');
        }
    } else {
        // Take everything in the top level (tar will recurse into subdirectories)
        entries = await readdir(absoluteInputPath);
    }

    // Handle SIGINT to clean up incomplete archive
    let cleanupNeeded = true;
    const sigintHandler = async () => {
        if (cleanupNeeded) {
            try {
                await unlink(absoluteOutputPath);
            } catch {
                // Ignore errors if file doesn't exist or can't be deleted
            }
            process.exit(130);
        }
    };
    process.once('SIGINT', sigintHandler);

    // Prepare tar options
    const tarCreateOptions = {
        file: absoluteOutputPath,
        cwd: absoluteInputPath,
        portable: false, // Preserve textual user/group names (critical for Linux)
        follow,
        gzip,
        zstd,
        /**
         * Called when tar encounters a warning.
         * @param {string} code - Warning code (e.g., "E_ISDIR", "E_PERM", etc.).
         * @param {string} message - Human-readable warning message.
         * @param {{path?: string}} [data] - Additional data associated with the warning.
         * @example
         * // Example onwarn handler
         * onwarn: (code, message, data) => {
         *     logger.warn(
         *         `⚠️  Tar warning (${code}): ${message}`,
         *         data?.path ? ` (${data.path})` : ''
         *     );
         * }
         */
        onwarn: (code, message, data) => {
            // node-tar v7+ onwarn signature: (code, message, data)
            logger.warn(
                `⚠️  Tar warning (${code}): ${message}`,
                data?.path ? ` (${data.path})` : ''
            );
        },
        /**
         * Filter function for tar.create().
         * Return true if the file should be included in the archive, false otherwise.
         * @param {string} path - Path to the file relative to the input directory.
         * @param {import('fs').Stats} stat - File statistics.
         * @returns {boolean} - Whether the file should be included in the archive.
         */
        filter: (path, stat) => {
            // Normalize path separators for cross‑platform pattern matching
            const normalizedPath = path.split(sep).join('/');

            // Check exclude patterns
            const isExcluded = exclude.some(pattern =>
                minimatch(normalizedPath, pattern, minimatchOptions)
            );
            if (isExcluded) return false;

            // Check file size limit
            if (maxFileSize && stat?.size > maxFileSize) {
                logger.log(`⏭️  Skipping large file: ${path} (${stat.size} bytes)`);
                return false;
            }

            return true;
        },
        ...tarOptions,
    };

    // Handle compression
    if (zstd) {
        if (gzip) {
            throw new Error('Cannot use both gzip and zstd compression');
        }
        tarCreateOptions.gzip = false;
        tarCreateOptions.zstd = typeof zstd === 'object' ? zstd : { level: zstdLevel };
    } else {
        tarCreateOptions.gzip = gzip;
    }

    try {
        // Create the archive from the list of entries
        await tarCreate(tarCreateOptions, entries);

        cleanupNeeded = false; // Archive successfully created
        process.off('SIGINT', sigintHandler);

        // Get size of the created file
        const fileStats = await stat(absoluteOutputPath);
        const size = fileStats.size;

        logger.log(`✅ Archive created: ${absoluteOutputPath} (${size} bytes)`);
        return { outputPath: absoluteOutputPath, size };
    } catch (err) {
        logger.error('❌ Archiving failed:', err);
        throw err;
    }
}
