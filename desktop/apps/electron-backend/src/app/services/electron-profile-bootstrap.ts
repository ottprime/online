import { app } from 'electron';
import { getElectronUserDataPath } from '@ottprime/shared/database';
import {
    getOTTPrimeDataRoot,
    migrateLegacyDataRoot,
    renameLegacyDatabaseFile,
} from '@ottprime/shared/database/path-utils';
import { selectLegacyProfile } from './legacy-profile';
import { activateSourceServerProfile } from './source-server-config';

// Before anything reads the data folder: ~/.ottprime → ~/.ottprime (copy, old kept).
migrateLegacyDataRoot((line) => console.log(`[ottprime] ${line}`));
activateSourceServerProfile();
// ottprime.db → ottprime.db (same folder, only a rename); never in the old read-only folder.
if (!/[\\/]\.ottprime$/.test(getOTTPrimeDataRoot())) {
    renameLegacyDatabaseFile((line) => console.log(`[ottprime] ${line}`));
}

const override = getElectronUserDataPath();
const current = override ?? app.getPath('userData');
const legacy = selectLegacyProfile(
    process.env.OTTPRIME_E2E_DATA_DIR?.trim() || app.getPath('appData'),
    current
);
if (legacy || override) app.setPath('userData', legacy ?? current);
