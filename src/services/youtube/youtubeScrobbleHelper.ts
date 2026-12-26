import PlaybackReporter from 'types/PlaybackReporter';
import {addMetadata} from './youtubeMetadata';

const youtubeScrobbleHelper: PlaybackReporter = {
    match(item) {
        return item.src.startsWith('youtube:video:') && !item.scrobbleAs;
    },

    onLoad(item) {
        // Add metadata for scrobbling.
        addMetadata(item);
    },
};

export default youtubeScrobbleHelper;
