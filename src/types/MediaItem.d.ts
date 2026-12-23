import BaseMediaObject from './BaseMediaObject';
import ItemType from './ItemType';
import LinearType from './LinearType';
import Lyrics from './Lyrics';
import MediaType from './MediaType';
import PlaybackType from './PlaybackType';

export default interface MediaItem extends BaseMediaObject {
    readonly itemType: ItemType.Media;
    readonly mediaType: MediaType;
    readonly duration: number; // Seconds
    readonly playedAt: number; // unix (a value of -1 means "playing now")
    // Everything below here should be optional.
    readonly linearType?: LinearType; // For radio streams
    readonly isExternalMedia?: boolean; // Not provided by the associated `MediaService` (described by `src`)
    readonly isLivePlayback?: boolean;
    readonly artists?: readonly string[];
    readonly albumArtists?: readonly string[];
    readonly album?: string;
    readonly disc?: number;
    readonly track?: number; // Album track number
    readonly year?: number;
    readonly unplayable?: boolean;
    readonly copyright?: string;
    // Playback.
    readonly playbackType?: PlaybackType;
    readonly playbackExpiresAt?: number;
    readonly srcs?: readonly string[]; // Playable sources that can't be derived from `src`.
    readonly proxy?: boolean;
    readonly startTime?: number;
    // Playlists.
    readonly playlistItemId?: string;
    // External IDs.
    readonly isrc?: string;
    readonly recording_mbid?: string;
    readonly recording_msid?: string; // ListenBrainz only
    readonly track_mbid?: string;
    readonly release_mbid?: string;
    readonly artist_mbids?: readonly string[];
    readonly caa_mbid?: string; // cover art archive
    readonly apple_id?: string;
    readonly spotify_id?: string;
    readonly soundcloud_id?: string;
    readonly youtube_id?: string;
    // Files.
    readonly fileName?: string;
    readonly blob?: Blob;
    readonly blobUrl?: string;
    readonly lyrics?: Lyrics; // embedded
    // ReplayGain.
    readonly albumGain?: number;
    readonly albumPeak?: number;
    readonly trackGain?: number;
    readonly trackPeak?: number;
    // Badges.
    readonly badge?: string;
    readonly bitRate?: number;
    readonly bpm?: number;
    readonly container?: string;
    readonly explicit?: boolean;
    readonly shareLink?: string;
    // Radio stations.
    readonly country?: string;
    readonly countryCode?: string;
    readonly editable?: boolean;
    readonly isFavoriteStation?: boolean;
    readonly skippable?: boolean;
    readonly onlineradiobox?: {
        readonly url: string;
    };
    readonly 'radio-browser.info'?: {
        readonly stationuuid: string;
    };
    // Radio tracks.
    readonly stationName?: string;
    readonly stationSrc?: string;
    // Videos.
    readonly aspectRatio?: number;
    // For YouTube videos (mainly).
    readonly owner?: {
        readonly name: string;
        readonly url?: string;
        readonly label?: string;
    };
    // Scrobbling.
    readonly scrobbleAs?: {
        readonly title: string;
        readonly artist: string;
        readonly album?: string;
    };
    readonly scrobbleOverride?: 'scrobble' | 'no-scrobble';
    // For last.fm/ListenBrainz/etc: (partial) link to original source (if any).
    readonly link?: {
        readonly src: string;
        readonly srcs?: readonly string[];
        readonly externalUrl?: string;
    };
    readonly links?: BaseMediaObject['links'] & {
        readonly album?: string;
        readonly albumArtists?: readonly string[];
        readonly artists?: readonly string[];
        readonly owner?: string;
    };
    readonly plex?: {
        readonly playQueueItemID?: number;
    };
    /**@deprecated */
    readonly albumArtist?: string;
}
