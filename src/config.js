// @ts-check
import { readFile } from 'node:fs/promises';

/**
 * Load configuration from a JSON file.
 * @param {string} configPath - Path to the config file.
 * @returns {Promise<Object>} - Parsed configuration.
 */
export async function loadConfig(configPath) {
    try {
        const content = await readFile(configPath, 'utf8');
        return JSON.parse(content);
    } catch (err) {
        if (err instanceof Error) {
            throw new Error(`Failed to load config file ${configPath}: ${err.message}`);
        } else {
            throw err;
        }
    }
}

/**
 * Merge configuration from file with CLI values (CLI takes precedence).
 * @param {{include?: string[], exclude?: string[], "no-gzip"?: boolean, zstd?: boolean, "zstd-level"?: number, follow?: boolean, "allow-empty"?: boolean, "max-size"?: number}} cliValues - Parsed CLI arguments.
 * @param {{include?: string[], exclude?: string[], gzip?: boolean, zstd?: boolean, zstdLevel?: number, follow?: boolean, allowEmpty?: boolean, maxFileSize?: number}} config - Configuration from file.
 * @returns {{include: string[], exclude: string[], gzip: boolean, zstd: boolean, zstdLevel: number, follow: boolean, allowEmpty: boolean, maxFileSize?: number}} - Merged options.
 */
export function mergeConfig(cliValues, config = {}) {
    return {
        include: cliValues.include || config.include || [],
        exclude: cliValues.exclude || config.exclude || [],
        gzip: cliValues['no-gzip'] !== undefined ? !cliValues['no-gzip'] : (config.gzip ?? true),
        zstd: cliValues.zstd ?? config.zstd ?? false,
        zstdLevel: cliValues['zstd-level'] ?? config.zstdLevel ?? 3,
        follow: cliValues.follow ?? config.follow ?? false,
        allowEmpty: cliValues['allow-empty'] ?? config.allowEmpty ?? false,
        maxFileSize: cliValues['max-size'] ?? config.maxFileSize,
    };
}
