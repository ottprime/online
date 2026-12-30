import { loadWebPlaybackEngines } from '@ottprime/ui/playback/web-engines';

export const ready = Promise.all([
    loadWebPlaybackEngines(),
    import('@ottprime/playlist/m3u/feature-player'),
]);
