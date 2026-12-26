import PlaybackReporter from 'types/PlaybackReporter';
import {isListenedTo} from 'services/localdb/listens';
import {getIdFromSrc} from './ibroadcastUtils';
import ibroadcastLibrary from './ibroadcastLibrary';

const ibroadcastPlaybackReporter: PlaybackReporter = {
    playbackStartDelay: 10_000,

    match(item) {
        return !!item.src.startsWith('ibroadcast:');
    },

    onStart({currentItem, startedAt}) {
        ibroadcastLibrary.scrobble(getIdFromSrc(currentItem), 'play', startedAt);
    },

    onStop({currentItem, startedAt, endedAt, duration}) {
        if (!isListenedTo(duration, startedAt, endedAt)) {
            ibroadcastLibrary.scrobble(getIdFromSrc(currentItem), 'skip', endedAt);
        }
    },
};

export default ibroadcastPlaybackReporter;
