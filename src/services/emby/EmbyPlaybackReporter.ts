import MediaType from 'types/MediaType';
import {LoadedPlaybackState} from 'types/PlaybackState';
import PlaybackReporter from 'types/PlaybackReporter';
import PlaybackType from 'types/PlaybackType';
import PlaylistItem from 'types/PlaylistItem';
import {Logger, getMediaObjectId} from 'utils';
import embyApi from './embyApi';
import embySettings, {EmbySettings} from './embySettings';

export default class EmbyPlaybackReporter implements PlaybackReporter {
    private readonly logger = new Logger(`${this.serviceId}PlaybackReporter`);

    constructor(private readonly settings: EmbySettings = embySettings) {}

    match(item: PlaylistItem): boolean {
        return !!item.src.startsWith(`${this.serviceId}:`);
    }

    onStart(state: LoadedPlaybackState) {
        this.reportStart(state);
    }

    onStop(state: LoadedPlaybackState) {
        this.reportStop(state);
    }

    onPause(state: LoadedPlaybackState) {
        this.reportProgress('pause', state);
    }

    onResume(state: LoadedPlaybackState) {
        this.reportProgress('unpause', state);
    }

    onProgress(state: LoadedPlaybackState) {
        this.reportProgress('timeupdate', state);
    }

    private get serviceId(): string {
        return this.settings.serviceId;
    }

    private async reportStart({currentItem, playbackId}: LoadedPlaybackState): Promise<void> {
        try {
            await embyApi.post(
                'Sessions/Playing',
                {
                    ItemId: getMediaObjectId(currentItem),
                    IsPaused: false,
                    PositionTicks: 0,
                    PlayMethod: this.getPlayMethod(currentItem.playbackType),
                    PlaySessionId: playbackId,
                },
                this.settings
            );
        } catch (err) {
            this.logger.error(err);
        }
    }

    private async reportStop({
        currentItem,
        currentTime,
        playbackId,
    }: LoadedPlaybackState): Promise<void> {
        try {
            const settings = this.settings;
            await embyApi.post(
                'Sessions/Playing/Stopped',
                {
                    ItemId: getMediaObjectId(currentItem),
                    IsPaused: true,
                    PositionTicks: Math.floor(currentTime * 10_000_000),
                    PlaySessionId: playbackId,
                },
                settings
            );
            if (currentItem.mediaType === MediaType.Video) {
                await embyApi.delete(
                    'Videos/ActiveEncodings',
                    {
                        DeviceId: settings.deviceId,
                        PlaySessionId: playbackId,
                    },
                    settings
                );
            }
        } catch (err) {
            this.logger.error(err);
        }
    }

    private async reportProgress(
        eventName: 'pause' | 'unpause' | 'timeupdate',
        {currentItem, currentTime, paused, playbackId}: LoadedPlaybackState
    ): Promise<void> {
        try {
            await embyApi.post(
                'Sessions/Playing/Progress',
                {
                    ItemId: getMediaObjectId(currentItem),
                    IsPaused: paused,
                    PositionTicks: Math.floor(currentTime * 10_000_000),
                    PlayMethod: this.getPlayMethod(currentItem.playbackType),
                    EventName: eventName,
                    PlaySessionId: playbackId,
                },
                this.settings
            );
        } catch (err) {
            this.logger.error(err);
        }
    }

    private getPlayMethod(playbackType: PlaybackType | undefined): 'DirectPlay' | 'Transcode' {
        return playbackType === undefined || playbackType === PlaybackType.Direct
            ? 'DirectPlay'
            : 'Transcode';
    }
}
