import PlaybackReporter from 'types/PlaybackReporter';
import PlaylistItem from 'types/PlaylistItem';
import {Logger} from 'utils';
import plexApi from './plexApi';

const logger = new Logger('plexPlaybackReporter');

const plexPlaybackReporter: PlaybackReporter = {
    match(item) {
        return !!item.src.startsWith('plex:');
    },

    onStart({currentItem}) {
        reportStart(currentItem);
    },

    onStop({currentItem}) {
        reportStop(currentItem);
    },

    onPause({currentItem, currentTime}) {
        reportProgress(currentItem, currentTime, 'paused');
    },

    onResume({currentItem, currentTime}) {
        reportProgress(currentItem, currentTime, 'playing');
    },

    onProgress({currentItem, currentTime, paused}) {
        reportProgress(currentItem, currentTime, paused ? 'paused' : 'playing');
    },
};

export default plexPlaybackReporter;

let mainPlayQueueItemID = 0;

async function reportStart(item: PlaylistItem): Promise<void> {
    try {
        if (!item.plex?.playQueueItemID) {
            mainPlayQueueItemID = 0;
            const playQueue = await plexApi.createPlayQueue(item);
            mainPlayQueueItemID = playQueue.playQueueSelectedItemID;
        }
        await reportState(item, 'playing', item.startTime);
    } catch (err) {
        logger.error(err);
    }
}

async function reportStop(item: PlaylistItem): Promise<void> {
    try {
        await reportState(item, 'stopped');
    } catch (err) {
        logger.error(err);
    }
}

async function reportProgress(
    item: PlaylistItem,
    currentTime: number,
    state: 'paused' | 'playing'
): Promise<void> {
    try {
        await reportState(item, state, currentTime);
    } catch (err) {
        logger.error(err);
    }
}

async function reportState(
    item: PlaylistItem,
    state: 'stopped' | 'paused' | 'playing' | 'buffering' | 'error',
    currentTime = 0
): Promise<void> {
    const playQueueItemID = item.plex?.playQueueItemID || mainPlayQueueItemID;
    if (playQueueItemID) {
        const [, , ratingKey] = item.src.split(':');
        await plexApi.fetch({
            path: '/:/timeline',
            params: {
                key: `/library/metadata/${ratingKey}`,
                ratingKey,
                playQueueItemID,
                state,
                time: String(Math.floor(currentTime) * 1000 || 1),
                duration: String(Math.floor(item.duration * 1000)),
            },
        });
    } else {
        logger.warn('reportState: `playQueueItemID` not defined', `state=${state}`);
    }
}
