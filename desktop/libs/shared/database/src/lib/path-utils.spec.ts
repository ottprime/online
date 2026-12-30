const homedirMock = jest.fn<string, []>();

jest.mock('os', () => ({
    ...jest.requireActual('os'),
    homedir: () => homedirMock(),
}));

import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import {
    OTTPRIME_DATA_DIR_ENV,
    OTTPRIME_E2E_DATA_DIR_ENV,
    getElectronConfigDirectory,
    getElectronUserDataPath,
    getOTTPrimeDataRoot,
    getOTTPrimeDatabaseDirectory,
    getOTTPrimeDatabasePath,
    migrateLegacyDataRoot,
} from './path-utils';

describe('path-utils', () => {
    let tempRoot: string;
    let originalEnvValue: string | undefined;
    let originalDataDirValue: string | undefined;

    beforeEach(() => {
        tempRoot = mkdtempSync(join(tmpdir(), 'ottprime-path-utils-'));
        homedirMock.mockReturnValue(join(tempRoot, 'home'));
        originalEnvValue = process.env[OTTPRIME_E2E_DATA_DIR_ENV];
        delete process.env[OTTPRIME_E2E_DATA_DIR_ENV];
        originalDataDirValue = process.env[OTTPRIME_DATA_DIR_ENV];
        delete process.env[OTTPRIME_DATA_DIR_ENV];
    });

    afterEach(() => {
        if (originalEnvValue === undefined) {
            delete process.env[OTTPRIME_E2E_DATA_DIR_ENV];
        } else {
            process.env[OTTPRIME_E2E_DATA_DIR_ENV] = originalEnvValue;
        }
        if (originalDataDirValue === undefined) {
            delete process.env[OTTPRIME_DATA_DIR_ENV];
        } else {
            process.env[OTTPRIME_DATA_DIR_ENV] = originalDataDirValue;
        }
        rmSync(tempRoot, { force: true, recursive: true });
    });

    it('uses and creates OTTPRIME_DATA_DIR as the data root', () => {
        const dataDir = join(tempRoot, 'volume');
        process.env[OTTPRIME_DATA_DIR_ENV] = ` ${dataDir} `;

        expect(getOTTPrimeDataRoot()).toBe(dataDir);
        expect(existsSync(dataDir)).toBe(true);
        expect(getOTTPrimeDatabasePath()).toBe(
            join(dataDir, 'databases', 'ottprime.db')
        );
    });

    it('isolates a selected server profile without changing the standalone data root', () => {
        const previous = process.env['OTTPRIME_SOURCE_PROFILE'];
        const profile = 'a'.repeat(64);
        process.env['OTTPRIME_SOURCE_PROFILE'] = profile;
        process.env[OTTPRIME_DATA_DIR_ENV] = tempRoot;
        try {
            expect(getOTTPrimeDatabasePath()).toBe(join(tempRoot, 'server-profiles', profile, 'databases', 'ottprime.db'));
            expect(getOTTPrimeDataRoot()).toBe(tempRoot);
            process.env['OTTPRIME_SOURCE_PROFILE'] = '../outside';
            expect(getOTTPrimeDatabasePath()).toBe(join(tempRoot, 'databases', 'ottprime.db'));
        } finally {
            if (previous === undefined) delete process.env['OTTPRIME_SOURCE_PROFILE'];
            else process.env['OTTPRIME_SOURCE_PROFILE'] = previous;
        }
    });

    it('lets the E2E override win over OTTPRIME_DATA_DIR', () => {
        const e2eDir = join(tempRoot, 'e2e');
        process.env[OTTPRIME_E2E_DATA_DIR_ENV] = e2eDir;
        process.env[OTTPRIME_DATA_DIR_ENV] = join(tempRoot, 'volume');

        expect(getOTTPrimeDataRoot()).toBe(e2eDir);
    });

    it('ignores a blank OTTPRIME_DATA_DIR', () => {
        process.env[OTTPRIME_DATA_DIR_ENV] = '   ';

        expect(getOTTPrimeDataRoot()).toBe(
            join(tempRoot, 'home', '.ottprime')
        );
    });

    it('uses and creates the E2E data dir override when the env variable is set', () => {
        const e2eDataDir = join(tempRoot, 'e2e-data');
        process.env[OTTPRIME_E2E_DATA_DIR_ENV] = e2eDataDir;

        expect(getOTTPrimeDataRoot()).toBe(e2eDataDir);
        expect(existsSync(e2eDataDir)).toBe(true);
    });

    it('falls back to ~/.ottprime when the env override is blank', () => {
        process.env[OTTPRIME_E2E_DATA_DIR_ENV] = '   ';

        const expectedRoot = join(tempRoot, 'home', '.ottprime');

        expect(getOTTPrimeDataRoot()).toBe(expectedRoot);
        expect(existsSync(expectedRoot)).toBe(true);
    });

    it('places the databases directory and database file under the data root', () => {
        const e2eDataDir = join(tempRoot, 'e2e-data');
        process.env[OTTPRIME_E2E_DATA_DIR_ENV] = e2eDataDir;

        const databaseDirectory = getOTTPrimeDatabaseDirectory();

        expect(databaseDirectory).toBe(join(e2eDataDir, 'databases'));
        expect(existsSync(databaseDirectory)).toBe(true);
        expect(getOTTPrimeDatabasePath()).toBe(
            join(e2eDataDir, 'databases', 'ottprime.db')
        );
    });

    it('returns null Electron user-data and config paths outside E2E runs', () => {
        expect(getElectronUserDataPath()).toBeNull();
        expect(getElectronConfigDirectory()).toBeNull();
    });

    it('creates Electron user-data and config directories under the E2E root', () => {
        const e2eDataDir = join(tempRoot, 'e2e-data');
        process.env[OTTPRIME_E2E_DATA_DIR_ENV] = e2eDataDir;

        const userDataPath = getElectronUserDataPath();
        const configDirectory = getElectronConfigDirectory();

        expect(userDataPath).toBe(join(e2eDataDir, 'user-data'));
        expect(configDirectory).toBe(join(e2eDataDir, 'config'));
        expect(existsSync(userDataPath as string)).toBe(true);
        expect(existsSync(configDirectory as string)).toBe(true);
    });

    describe('OTTPrime data folder', () => {
        const home = () => join(tempRoot, 'home');
        const seedLegacy = () => {
            const db = join(home(), '.ottprime', 'databases');
            mkdirSync(db, { recursive: true });
            writeFileSync(join(db, 'ottprime.db'), 'sqlite-bytes');
            writeFileSync(join(home(), '.ottprime', 'settings.json'), '{}');
        };

        it('keeps using ~/.ottprime until a verified copy exists', () => {
            seedLegacy();
            expect(getOTTPrimeDataRoot()).toBe(join(home(), '.ottprime'));
        });

        it('copies ~/.ottprime once and never touches the old folder', () => {
            seedLegacy();
            migrateLegacyDataRoot();
            expect(getOTTPrimeDataRoot()).toBe(join(home(), '.ottprime'));
            expect(readFileSync(join(home(), '.ottprime', 'databases', 'ottprime.db'), 'utf8')).toBe('sqlite-bytes');
            expect(readFileSync(join(home(), '.ottprime', 'databases', 'ottprime.db'), 'utf8')).toBe('sqlite-bytes');
            // A second start does not copy again over newer data.
            writeFileSync(join(home(), '.ottprime', 'databases', 'ottprime.db'), 'newer');
            migrateLegacyDataRoot();
            expect(readFileSync(join(home(), '.ottprime', 'databases', 'ottprime.db'), 'utf8')).toBe('newer');
        });

        it('postpones the copy while the old database is open', () => {
            seedLegacy();
            writeFileSync(join(home(), '.ottprime', 'databases', 'ottprime.db-wal'), 'pending');
            const lines: string[] = [];
            migrateLegacyDataRoot((line) => lines.push(line));
            expect(lines.join()).toContain('postponed');
            expect(getOTTPrimeDataRoot()).toBe(join(home(), '.ottprime'));
        });

        it('replaces a half-finished copy left by an interrupted start', () => {
            seedLegacy();
            mkdirSync(join(home(), '.ottprime'), { recursive: true });
            writeFileSync(join(home(), '.ottprime', 'partial'), 'x');
            migrateLegacyDataRoot();
            expect(existsSync(join(home(), '.ottprime', 'partial'))).toBe(false);
            expect(getOTTPrimeDataRoot()).toBe(join(home(), '.ottprime'));
        });
    });
});
