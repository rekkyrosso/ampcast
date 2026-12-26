import LinearType from 'types/LinearType';
import {LoadedPlaybackState} from 'types/PlaybackState';
import PlaybackReporter from 'types/PlaybackReporter';
import PlaylistItem from 'types/PlaylistItem';
import {Logger, getMediaObjectId} from 'utils';
import {isListenedTo} from 'services/localdb/listens';
import SubsonicApi from './SubsonicApi';

export default class SubsonicPlaybackReporter implements PlaybackReporter {
    private readonly logger = new Logger(`${this.serviceId}PlaybackReporter`);

    constructor(private readonly api: SubsonicApi) {}

    progressInterval = 60_000;

    match(item: PlaylistItem): boolean {
        return (
            !!item.src.startsWith(`${this.serviceId}:`) && item.linearType !== LinearType.Station
        );
    }

    onStart(state: LoadedPlaybackState) {
        this.reportStart(state);
    }

    onStop(state: LoadedPlaybackState) {
        this.reportStop(state);
    }

    onPause(state: LoadedPlaybackState) {
        this.reportProgress(state);
    }

    onResume(state: LoadedPlaybackState) {
        this.reportProgress(state);
    }

    onProgress(state: LoadedPlaybackState) {
        this.reportProgress(state);
    }

    private get serviceId(): string {
        return this.api.serviceId;
    }

    private async reportStart({currentItem}: LoadedPlaybackState): Promise<void> {
        try {
            const api = this.api;
            const id = getMediaObjectId(currentItem);
            if (api.openSubsonic?.playbackReport) {
                // Need to concat these.
                await api.reportPlayback({
                    state: 'starting',
                    mediaId: id,
                    mediaType: 'song',
                    positionMs: 0,
                });
                await api.reportPlayback({
                    state: 'playing',
                    mediaId: id,
                    mediaType: 'song',
                    positionMs: 0,
                });
            } else {
                await api.scrobble({id, submission: false});
            }
        } catch (err) {
            this.logger.error(err);
        }
    }

    private async reportStop({
        currentItem,
        startedAt,
        currentTime,
        duration
    }: LoadedPlaybackState): Promise<void> {
        try {
            const api = this.api;
            const id = getMediaObjectId(currentItem);
            if (api.openSubsonic?.playbackReport) {
                await api.reportPlayback({
                    state: 'stopped',
                    mediaId: id,
                    mediaType: 'song',
                    positionMs: Math.floor(currentTime * 1000),
                });
            } else if (isListenedTo(duration, startedAt, Date.now())) {
                await api.scrobble({id, time: startedAt, submission: true});
            }
        } catch (err) {
            this.logger.error(err);
        }
    }

    private async reportProgress({
        currentItem,
        currentTime,
        paused,
    }: LoadedPlaybackState): Promise<void> {
        try {
            const api = this.api;
            if (api.openSubsonic?.playbackReport) {
                await api.reportPlayback({
                    state: paused ? 'paused' : 'playing',
                    mediaId: getMediaObjectId(currentItem),
                    mediaType: 'song',
                    positionMs: Math.floor(currentTime * 1000),
                });
            }
        } catch (err) {
            this.logger.error(err);
        }
    }
}
