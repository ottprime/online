import type { PlaylistsService } from '@ottprime/services';
import type { FavoriteChannelMembershipEvents } from '@ottprime/services/favorites-events';
import type { NotificationService } from '@ottprime/services/notifications';
import type { M3uFavoriteState, Channel } from '@ottprime/shared/interfaces';
import { firstValueFrom } from 'rxjs';

export type FavoriteEdit = { playlistId: string } & (
    { channel: Channel; added: boolean } | { channelIds: string[] }
);

/** Persist an edit and publish feedback only for the profile that started it. */
export async function persistFavoriteEdit(
    service: Pick<PlaylistsService, 'mutateM3uFavorites'>,
    notifications: Pick<NotificationService, 'success' | 'error'>,
    membership: Pick<FavoriteChannelMembershipEvents, 'notify'>,
    edit: FavoriteEdit,
    requireOwner: () => void
): Promise<M3uFavoriteState> {
    requireOwner();
    const playlist = await firstValueFrom(
        service.mutateM3uFavorites(
            edit.playlistId,
            'channelIds' in edit
                ? { kind: 'reorder', channelIds: edit.channelIds }
                : {
                      kind: edit.added ? 'add' : 'remove',
                      url: edit.channel.url,
                      channelId: edit.channel.id,
                  }
        )
    );
    requireOwner();
    if ('channel' in edit) {
        membership.notify({
            sourceType: 'm3u',
            playlistId: edit.playlistId,
            streamUrl: edit.channel.url,
        });
        notifications.success('CHANNELS.FAVORITES_UPDATED');
    }
    return playlist;
}
