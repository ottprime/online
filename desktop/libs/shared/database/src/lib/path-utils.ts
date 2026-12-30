import {
    cpSync,
    existsSync,
    mkdirSync,
    readdirSync,
    renameSync,
    rmSync,
    statSync,
    writeFileSync,
} from 'fs';
import { homedir } from 'os';
import { join } from 'path';

export const OTTPRIME_E2E_DATA_DIR_ENV = 'OTTPRIME_E2E_DATA_DIR';

/**
 * Operator-selected data root for deployments that keep the database on a
 * mounted volume, for example `/data`. The E2E override wins.
 */
export const OTTPRIME_DATA_DIR_ENV = 'OTTPRIME_DATA_DIR';

function ensureDirectory(dirPath: string): string {
    if (!existsSync(dirPath)) {
        mkdirSync(dirPath, { recursive: true });
    }

    return dirPath;
}

export function getOTTPrimeDataRoot(): string {
    const e2eDataDir = process.env[OTTPRIME_E2E_DATA_DIR_ENV]?.trim();

    if (e2eDataDir) {
        return ensureDirectory(e2eDataDir);
    }

    const dataDir = process.env[OTTPRIME_DATA_DIR_ENV]?.trim();

    if (dataDir) {
        return ensureDirectory(dataDir);
    }

    return defaultDataRoot();
}

/** OTTPrime data folder. The inherited `.ottprime` stays as a read-only fallback. */
const DATA_DIR = '.ottprime';
const LEGACY_DATA_DIR = '.ottprime';
/** Written only after a complete, verified copy: until then the old folder is used. */
const READY_MARK = '.ottprime-data-ready';

function defaultDataRoot(): string {
    const fresh = join(homedir(), DATA_DIR);
    if (existsSync(join(fresh, READY_MARK))) return fresh;
    const legacy = join(homedir(), LEGACY_DATA_DIR);
    if (existsSync(legacy)) return legacy;
    ensureDirectory(fresh);
    writeFileSync(join(fresh, READY_MARK), 'new\n');
    return fresh;
}

function tally(dir: string): { files: number; bytes: number } {
    let files = 0;
    let bytes = 0;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) {
            const inner = tally(path);
            files += inner.files;
            bytes += inner.bytes;
        } else if (entry.isFile()) {
            files += 1;
            bytes += statSync(path).size;
        }
    }
    return { files, bytes };
}

function liveDatabase(root: string): boolean {
    const databases = join(root, 'databases');
    if (!existsSync(databases)) return false;
    return readdirSync(databases).some((name) => {
        if (!name.endsWith('-wal')) return false;
        try {
            return statSync(join(databases, name)).size > 0;
        } catch {
            return false;
        }
    });
}

/**
 * Once, at startup before any database opens: copies `~/.ottprime` to
 * `~/.ottprime`. The old folder is never changed or deleted, so a failed or
 * interrupted copy simply keeps the app on the old folder. Skipped while the
 * old database looks open (a non-empty write-ahead log).
 */
export function migrateLegacyDataRoot(log: (line: string) => void = () => undefined): void {
    if (
        process.env[OTTPRIME_E2E_DATA_DIR_ENV]?.trim() ||
        process.env[OTTPRIME_DATA_DIR_ENV]?.trim()
    ) {
        return;
    }
    const fresh = join(homedir(), DATA_DIR);
    const legacy = join(homedir(), LEGACY_DATA_DIR);
    if (existsSync(join(fresh, READY_MARK)) || !existsSync(legacy)) return;
    if (liveDatabase(legacy)) {
        log('data folder: old database is open, copy postponed');
        return;
    }
    try {
        if (existsSync(fresh)) rmSync(fresh, { recursive: true, force: true });
        cpSync(legacy, fresh, { recursive: true, preserveTimestamps: true });
        const before = tally(legacy);
        const after = tally(fresh);
        if (before.files !== after.files || before.bytes !== after.bytes) {
            throw new Error(`copy mismatch ${before.files}/${before.bytes} vs ${after.files}/${after.bytes}`);
        }
        writeFileSync(join(fresh, READY_MARK), `copied ${new Date().toISOString()}\n`);
        log(`data folder: copied ${after.files} files to ${DATA_DIR}`);
    } catch (error) {
        log(`data folder: copy failed, staying on the old folder (${String(error).slice(0, 200)})`);
        try {
            rmSync(fresh, { recursive: true, force: true });
        } catch {
            /* the old folder is used either way */
        }
    }
}

export function getOTTPrimeDatabaseDirectory(): string {
    const profile = process.env['OTTPRIME_SOURCE_PROFILE'];
    if (profile && /^[a-f0-9]{64}$/.test(profile)) {
        return ensureDirectory(join(getOTTPrimeDataRoot(), 'server-profiles', profile, 'databases'));
    }
    return ensureDirectory(join(getOTTPrimeDataRoot(), 'databases'));
}

const DB_FILE = 'ottprime.db';
const LEGACY_DB_FILE = 'ottprime.db';

/** Own file name; the inherited `ottprime.db` is used only until the startup rename ran. */
export function getOTTPrimeDatabasePath(): string {
    const directory = getOTTPrimeDatabaseDirectory();
    const fresh = join(directory, DB_FILE);
    const legacy = join(directory, LEGACY_DB_FILE);
    return !existsSync(fresh) && existsSync(legacy) ? legacy : fresh;
}

/**
 * Once, at startup before any database opens: renames `ottprime.db` (and its
 * -wal/-shm) to `ottprime.db` in the same folder. A rename moves no data; if
 * any step fails everything is put back and the old name keeps working.
 */
export function renameLegacyDatabaseFile(log: (line: string) => void = () => undefined): void {
    try {
        const directory = getOTTPrimeDatabaseDirectory();
        const fresh = join(directory, DB_FILE);
        const legacy = join(directory, LEGACY_DB_FILE);
        if (existsSync(fresh) || !existsSync(legacy)) return;
        const done: string[] = [];
        try {
            for (const suffix of ['-wal', '-shm', '']) {
                if (!existsSync(legacy + suffix)) continue;
                renameSync(legacy + suffix, fresh + suffix);
                done.push(suffix);
            }
            log(`database file renamed to ${DB_FILE}`);
        } catch (error) {
            for (const suffix of done.reverse()) {
                try {
                    renameSync(fresh + suffix, legacy + suffix);
                } catch {
                    /* best effort: the old name is still tried first */
                }
            }
            log(`database rename failed, keeping ${LEGACY_DB_FILE} (${String(error).slice(0, 160)})`);
        }
    } catch {
        /* keep the old name */
    }
}

export function getElectronUserDataPath(): string | null {
    const e2eDataDir = process.env[OTTPRIME_E2E_DATA_DIR_ENV]?.trim();

    if (!e2eDataDir) {
        return null;
    }

    return ensureDirectory(join(e2eDataDir, 'user-data'));
}

export function getElectronConfigDirectory(): string | null {
    const e2eDataDir = process.env[OTTPRIME_E2E_DATA_DIR_ENV]?.trim();

    if (!e2eDataDir) {
        return null;
    }

    return ensureDirectory(join(e2eDataDir, 'config'));
}
