import { SERVER_USER_STATE_NAMESPACES } from '@ottprime/shared/interfaces';
import { createSourceProfileUserDataStorage } from './source-profile-user-data';

describe('source-profile activity migration', () => {
    afterEach(() => localStorage.clear());
    it('adopts every old instance namespace once without changing its original cache', () => {
        const profile = 'ottprime-server:nas';
        for (const namespace of SERVER_USER_STATE_NAMESPACES)
            localStorage.setItem(
                `ottprime-server:cache:nas:${namespace}`,
                JSON.stringify({ source: ['saved'] })
            );
        const storage = createSourceProfileUserDataStorage(profile, 'nas');
        for (const namespace of SERVER_USER_STATE_NAMESPACES) {
            const raw = localStorage.getItem(
                `ottprime-server:cache:nas:${namespace}`
            );
            expect(storage.getItem(namespace)).toBe(raw);
            expect(localStorage.getItem(`${profile}:${namespace}`)).toBe(raw);
            storage.removeItem(namespace);
            expect(
                createSourceProfileUserDataStorage(profile, 'nas').getItem(
                    namespace
                )
            ).toBeNull();
            expect(
                localStorage.getItem(`ottprime-server:cache:nas:${namespace}`)
            ).toBe(raw);
        }
    });
    it('keeps newer profile values and isolates another server and the original library', () => {
        localStorage.setItem(
            'ottprime-server:cache:nas:xtream-favorites',
            '{"a":["old"]}'
        );
        localStorage.setItem(
            'ottprime-server:nas:xtream-favorites',
            '{"a":["new"]}'
        );
        localStorage.setItem('xtream-favorites', '{"local":["original"]}');
        expect(
            createSourceProfileUserDataStorage(
                'ottprime-server:nas',
                'nas'
            ).getItem('xtream-favorites')
        ).toContain('new');
        expect(
            createSourceProfileUserDataStorage(
                'ottprime-server:other',
                'other'
            ).getItem('xtream-favorites')
        ).toBeNull();
        expect(
            createSourceProfileUserDataStorage('ottprime').getItem(
                'xtream-favorites'
            )
        ).toContain('original');
    });
    it('does not resurrect old activity when a new-profile write or removal precedes its first read', () => {
        localStorage.setItem(
            'ottprime-server:cache:nas:xtream-favorites',
            '{"a":["old"]}'
        );
        const storage = createSourceProfileUserDataStorage(
            'ottprime-server:nas',
            'nas'
        );
        storage.removeItem('xtream-favorites');
        expect(storage.getItem('xtream-favorites')).toBeNull();
        storage.setItem('xtream-favorites', '{}');
        expect(storage.getItem('xtream-favorites')).toBe('{}');
    });
});
