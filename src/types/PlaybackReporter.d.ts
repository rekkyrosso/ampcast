import {LoadedPlaybackState} from './PlaybackState';
import PlaylistItem from './PlaylistItem';

export default interface PlaybackReporter {
    playbackStartDelay?: number; // Default: two seconds.
    progressInterval?: number;   // Default: ten seconds.
    match: (item: PlaylistItem) => boolean;
    onLoad?: (item: PlaylistItem) => void;
    onStart?: (item: LoadedPlaybackState) => void;
    onStop?: (item: LoadedPlaybackState) => void;
    onPause?: (item: LoadedPlaybackState) => void;
    onResume?: (item: LoadedPlaybackState) => void;
    onProgress?: (item: LoadedPlaybackState) => void;
}
