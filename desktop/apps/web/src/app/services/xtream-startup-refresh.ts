import type { Injector } from '@angular/core';
import { PlaylistActions } from '@ottprime/m3u-state';
import { NotificationService } from '@ottprime/services/notifications';
import { XtreamStartupRefreshService } from '@ottprime/services/xtream-startup-refresh';
import {
    isXtreamAccountPlaylist,
    normalizeXtreamContentTypes,
    type PlaylistMeta,
} from '@ottprime/shared/interfaces';
import { Store } from '@ngrx/store';

export async function refreshXtreamPlaylistsOnStartup(
    injector: Injector,
    sources: PlaylistMeta[]
): Promise<void> {
    const refresh = injector.get(XtreamStartupRefreshService);
    const store = injector.get(Store);
    let failed = false;

    for (const source of sources) {
        if (
            source.portalUrl ||
            !isXtreamAccountPlaylist(source) ||
            !normalizeXtreamContentTypes(source.xtreamContentTypes).includes(
                'live'
            )
        )
            continue;
        try {
            const result = await refresh.refreshLive(source);
            if (!result) continue;
            const { updateDate, recoveryFailed } = result;
            if (recoveryFailed) failed = true;

            window.dispatchEvent(new Event('ottprime-favorites-changed'));
            window.dispatchEvent(new Event('ottprime-history-changed'));
            store.dispatch(
                PlaylistActions.xtreamStartupRefreshCommitted({
                    playlistId: source._id,
                    updateDate,
                })
            );
        } catch {
            failed = true;
        }
    }
    if (failed)
        injector
            .get(NotificationService)
            .error('HOME.PLAYLISTS.XTREAM_STARTUP_REFRESH_FAILED');
}
