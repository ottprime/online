import { ChannelActions } from '@ottprime/m3u-state';
import { Channel } from '@ottprime/shared/interfaces';

export function createM3uChannelPlaybackRequest(channel: Channel) {
    return ChannelActions.setActiveChannel({
        channel,
        startPlayback: true,
    });
}
