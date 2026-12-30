import { pickChannelLogo } from '@ottprime/epg/data-access';
import { resolveChannelEpgLookupKey } from '@ottprime/m3u-state';
import { Channel } from '@ottprime/shared/interfaces';

/**
 * Logo for an M3U channel row: the playlist's `tvg-logo` first and the
 * guide's `<icon>` as fallback, or the other way round when the user
 * prefers guide logos (`preferEpgChannelLogos`).
 */
export function resolveChannelLogo(
    channel: Channel | null | undefined,
    channelIconMap: ReadonlyMap<string, string | null | undefined>,
    preferEpg = false
): string {
    const channelId = resolveChannelEpgLookupKey(channel);
    return pickChannelLogo(
        channel?.tvg?.logo,
        channelId ? channelIconMap.get(channelId) : '',
        preferEpg
    );
}
