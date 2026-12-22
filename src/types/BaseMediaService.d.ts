import type React from 'react';
import type {DialogProps} from 'components/Dialog';
import type {IconName} from 'components/Icon';
import Auth from './Auth';
import CreatePlaylistOptions from './CreatePlaylistOptions';
import FilterType from './FilterType';
import ItemType from './ItemType';
import LibraryAction from './LibraryAction';
import Lyrics from './Lyrics';
import MediaArtist from './MediaArtist';
import MediaFilter from './MediaFilter';
import MediaItem from './MediaItem';
import MediaObject from './MediaObject';
import MediaPlaylist from './MediaPlaylist';
import MediaService from './MediaService';
import MediaSource, {AnyMediaSource} from './MediaSource';
import Pager from './Pager';
import PlaybackData from './PlaybackData';
import Pin, {Pinnable} from './Pin';
import Thumbnail from './Thumbnail';

type BaseMediaService = Auth & {
    readonly id: MediaServiceId;
    readonly name: string;
    readonly icon: MediaServiceId;
    readonly url: string;
    compareForRating: <T extends MediaObject>(a: T, b: T) => boolean; // TODO: Make optional.
    // Everything below here should be optional.
    readonly browsable?: boolean;
    readonly root?: AnyMediaSource;
    readonly sources?: readonly AnyMediaSource[];
    readonly listingName?: string; // Longer name for disambiguation
    readonly internetRequired?: boolean;
    readonly secureContextRequired?: boolean;
    readonly credentialsLocked?: boolean;
    readonly credentialsRequired?: boolean;
    readonly credentialsUrl?: string;
    readonly defaultNoScrobble?: boolean;
    readonly lyricsDisabled?: boolean;
    readonly icons?: Partial<Record<LibraryAction, IconName>>;
    readonly labels?: Partial<Record<LibraryAction, string>>;
    readonly editablePlaylists?: MediaSource<MediaPlaylist>;
    readonly starRatingIncrement?: 0.5 | 1; // Default is 1.
    readonly Components?: {
        readonly Credentials?: React.FC<{service: MediaService}>;
        readonly Login?: React.FC<{service: MediaService}>;
        // Radio stations.
        readonly EditStationDialog?: React.FC<DialogProps & {station: MediaItem}>;
        readonly CreateStationDialog?: React.FC<DialogProps>;
        readonly ManageStations?: React.FC<{service: MediaService}>;
    };
    // For services that play audio in an iframe.
    readonly iframeAudioPlayback?:
        | {
              readonly showContent?: false | undefined;
              readonly showCoverArt?: boolean; // Show CoverArt visualizer instead.
          }
        | {
              readonly showContent: true;
              readonly isCoverArt?: boolean; // Shows enough metadata to not require a hover state.
          };
    addMetadata?: <T extends MediaObject>(item: T) => Promise<T>;
    addUserData?: (items: readonly MediaObject[]) => Promise<void>;
    addToPlaylist?: (
        playlist: MediaPlaylist,
        items: readonly MediaItem[],
        position?: number
    ) => Promise<void>;
    bulkRate?: (items: readonly MediaObject[], ratings: readonly number[]) => Promise<void>;
    bulkStore?: (items: readonly MediaObject[], inLibrary: boolean) => Promise<void>;
    canFollow?: (item: MediaArtist, inListView?: boolean) => boolean;
    canPin?: (item: MediaObject, inListView?: boolean) => boolean;
    canRate?: (item: MediaObject, inListView?: boolean) => boolean;
    canStore?: (item: MediaObject, inListView?: boolean) => boolean;
    createPlaylist?: <T extends MediaItem>(
        name: string,
        options?: CreatePlaylistOptions<T>
    ) => Promise<MediaPlaylist>;
    createRadioPager?: (radio: MediaItem) => Pager<MediaItem>;
    createRelatedItemsPager?: <T extends MediaObject>(item: T) => Pager<T> | undefined;
    createRelatedPlaylistsSource?: <T extends MediaObject>(
        item: T
    ) => MediaSource<MediaPlaylist> | undefined;
    createShareLink?: (item: MediaObject) => Promise<string>;
    createSongsPager?: (song: MediaItem) => Pager<T>;
    createSourceFromObject?: <T extends MediaObject>(src: string) => MediaSource<T>;
    createSourceFromPin?: <T extends Pinnable>(pin: Pin) => MediaSource<T>;
    deletePlaylist?: (playlist: MediaPlaylist) => Promise<void>;
    editPlaylist?: (playlist: MediaPlaylist) => Promise<MediaPlaylist>;
    getDroppedItems?: (
        type: DataTransferItem['type'],
        data: string
    ) => Promise<readonly MediaItem[]>;
    getFilters?: (filterType: FilterType, itemType: ItemType) => Promise<readonly MediaFilter[]>;
    getLyrics?: (item: MediaItem) => Promise<Lyrics | null>;
    getMediaObject?: <T extends MediaObject>(src: string) => Promise<T>;
    getPlayableUrl?: (item: MediaItem) => string;
    getPlaybackData?: (item: MediaItem) => Promise<PlaybackData>;
    getPlaylistByName?: (name: string) => Promise<MediaPlaylist | undefined>;
    getThumbnailUrl?: (url: string) => string;
    getThumbnails?: (
        item: MediaItem,
        signal?: AbortSignal
    ) => Promise<readonly Thumbnail[] | undefined>;
    lookup?: (
        artist: string,
        title: string,
        limit?: number,
        timeout?: number
    ) => Promise<readonly MediaItem[]>;
    lookupByISRC?: (
        isrcs: readonly string[],
        limit?: number,
        timeout?: number
    ) => Promise<readonly MediaItem[]>;
    movePlaylistItems?: (
        playlist: MediaPlaylist,
        items: readonly MediaItem[],
        toIndex: number
    ) => Promise<void>;
    rate?: (item: MediaObject, rating: number) => Promise<void>;
    removePlaylistItems?: (playlist: MediaPlaylist, items: readonly MediaItem[]) => Promise<void>;
    scrobble?: () => void;
    store?: (item: MediaObject, inLibrary: boolean) => Promise<void>;
};

export default BaseMediaService;
