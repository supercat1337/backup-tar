# backup-tar

`backup-tar` is a command-line utility for creating **metadata‑preserving** TAR archives, specifically designed for Linux backups. It retains original file owners, groups, and permissions (via `portable: false`), and offers flexible inclusion/exclusion patterns, modern compression (Zstd), size‑based filtering, JSON output, and configuration files.

## Features

- ✅ **Full Linux metadata** – preserves `uid`, `gid`, `uname`, `gname`, and permissions (critical for restores).
- ✅ **Include / exclude patterns** – use globs (via `minimatch`) to select exactly what you need.
- ✅ **Modern compression** – Gzip (default) or **Zstandard** (`--zstd`) with adjustable level.
- ✅ **Skip large files** – `--max-size` prevents archiving files above a threshold.
- ✅ **Configuration file** – JSON file (default `.backuprc`) for reusable settings.
- ✅ **Quiet & JSON modes** – `--quiet` suppresses logs, `--json` outputs machine‑readable results.
- ✅ **Signal handling** – incomplete archives are cleaned up on `SIGINT` (Ctrl+C).
- ✅ **Written in ESM** – modern JavaScript with JSDoc types.

## Installation

### From GitHub

```bash
git clone https://github.com/supercat1337/backup-tar.git
cd backup-tar
npm install
npm link
```

After linking, the command `backup-tar` will be available globally.

## Usage

```
backup-tar [options] <input_dir> <output_file.tar.gz|.tar.zst|.tar>
```

### Basic examples

Archive an entire directory with default exclusions (`node_modules`, `.git`, logs, etc.):

```bash
backup-tar ./my-project backup.tar.gz
```

Include only specific files (e.g., source code and configs):

```bash
backup-tar --include 'src/**/*.js' --include 'config/*.json' ./app code.tar.gz
```

Exclude patterns (logs and temporary files):

```bash
backup-tar --exclude '*.log' --exclude 'tmp/**' ./data backup.tar.gz
```

Use Zstandard compression (level 5) for better ratio/speed:

```bash
backup-tar --zstd --zstd-level 5 ./src backup.tar.zst
```

Skip files larger than 100 MB:

```bash
backup-tar --max-size 100M ./large backup.tar.gz
```

Quiet mode with JSON output (for scripting):

```bash
backup-tar --json --quiet ./project backup.tar.gz
```

### Options

| Flag                      | Description                                                             |
| ------------------------- | ----------------------------------------------------------------------- |
| `-h, --help`              | Show help message                                                       |
| `-c, --config <path>`     | Path to JSON config file (default: `.backuprc`)                         |
| `-i, --include <pattern>` | Include only files matching pattern (can be repeated)                   |
| `-e, --exclude <pattern>` | Exclude files matching pattern (can be repeated)                        |
| `--no-gzip`               | Disable Gzip compression (use with `--zstd` or for uncompressed `.tar`) |
| `--zstd`                  | Use Zstandard compression (mutually exclusive with gzip)                |
| `--zstd-level <level>`    | Zstd compression level (1–22, default: 3)                               |
| `-f, --follow`            | Follow symbolic links                                                   |
| `--allow-empty`           | Allow archiving even if the directory is empty                          |
| `--max-size <size>`       | Skip files larger than this size (e.g., `10M`, `1G`)                    |
| `-q, --quiet`             | Suppress informational output (errors still shown)                      |
| `--json`                  | Output result as JSON (implies `--quiet`)                               |

## Configuration file

You can store default options in a JSON file (by default `.backuprc` in the current directory). Example:

```json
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
```

CLI flags always override values from the config file.

## JSON output

When `--json` is used, the tool outputs a JSON object to stdout:

**On success:**

```json
{
    "success": true,
    "input": "/absolute/path/to/input_dir",
    "inputRaw": "./project",
    "output": "/absolute/path/to/backup.tar.gz",
    "size": 1234567,
    "timestamp": "2025-02-25T12:34:56.789Z"
}
```

**On error:**

```json
{
    "success": false,
    "error": "Error message",
    "stack": "Error stack trace"
}
```

This makes it easy to integrate with other tools.

## License

MIT © supercat1337
