// @ts-check

 /**
 * Print CLI help message
 */
export function printHelp() {
    console.log(`
Usage: node create-archive.js [options] <input_dir> <output_file.tar.gz|.tar.zst|.tar>

Options:
  -h, --help            Show this help message
  -c, --config <path>   Path to configuration file (JSON, default: .backuprc)
  -i, --include <pattern> Include only files matching pattern (can be repeated)
  -e, --exclude <pattern> Exclude pattern (can be repeated)
  --no-gzip             Disable Gzip compression (use with --zstd or no compression)
  --zstd                Use Zstandard compression (mutually exclusive with gzip)
  --zstd-level <level>  Zstd compression level (1-22, default: 3)
  -f, --follow          Follow symbolic links
  --allow-empty         Allow archiving even if input directory is empty
  --max-size <size>     Skip files larger than this size (e.g., "10M", "1G")
  -q, --quiet           Suppress informational output (errors still shown)
  --json                Output result as JSON (implies --quiet)

Configuration file example (.backuprc):
{
  "include": ["src/**/*.js", "config/*.json"],
  "exclude": ["**/*.test.js"],
  "follow": true,
  "allowEmpty": false,
  "gzip": true,
  "zstd": false,
  "zstdLevel": 3,
  "maxFileSize": 10485760
}

Examples:
  node create-archive.js ./my-project backup.tar.gz
  node create-archive.js --include 'src/**/*.js' --include 'public/**' ./app code.tar.gz
  node create-archive.js --exclude '*.log' --exclude 'tmp' ./data backup.tar.gz
  node create-archive.js --zstd --zstd-level 5 ./src backup.tar.zst
  node create-archive.js --no-gzip ./config config.tar
  node create-archive.js --max-size 100M ./large backup.tar.gz
  node create-archive.js --json --quiet ./project backup.tar.gz   # Only JSON output
`);
}