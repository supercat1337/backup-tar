// @ts-check

// Parse size strings (e.g., "10M" -> 10 * 1024 * 1024)
export const parseSize = (/** @type {string} */ str) => {
    if (!str) return undefined;
    const match = str.match(/^(\d+(?:\.\d+)?)([kKmMgGtT]?)$/);
    if (!match) throw new Error(`Invalid size format: ${str}`);
    const [, num, unit] = match;
    const bytes = parseFloat(num);
    const multipliers = { k: 1024, m: 1024 ** 2, g: 1024 ** 3, t: 1024 ** 4 };
    const multiplier = multipliers[unit.toLowerCase()] || 1;
    return Math.floor(bytes * multiplier);
};