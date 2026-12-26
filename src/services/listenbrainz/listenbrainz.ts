import Action from 'types/Action';
import CreatePlaylistOptions from 'types/CreatePlaylistOptions';
import ItemType from 'types/ItemType';
import Listen from 'types/Listen';
import MediaItem from 'types/MediaItem';
import MediaObject from 'types/MediaObject';
import MediaPlaylist from 'types/MediaPlaylist';
import Pager from 'types/Pager';
import Scrobbler from 'types/Scrobbler';
import {ScrobblerId} from 'types/MediaServiceId';
import ServiceType from 'types/ServiceType';
import {dispatchMetadataChanges} from 'services/metadata';
import SimplePager from 'services/pagers/SimplePager';
import listenbrainzApi from './listenbrainzApi';
import {
    observeConnecting,
    observeConnectionLogging,
    observeIsLoggedIn,
    isConnected,
    isLoggedIn,
    login,
    logout,
    reconnect,
} from './listenbrainzAuth';
import listenbrainzSources, {
    createSourceFromPin,
    listenbrainzPlaylists,
    listenbrainzScrobbles,
} from './listenbrainzSources';
import ListenBrainzHistoryPager from './ListenBrainzHistoryPager';

const serviceId: ScrobblerId = 'listenbrainz';

const listenbrainz: Scrobbler = {
    serviceType: ServiceType.DataService,
    id: serviceId,
    name: 'ListenBrainz',
    icon: serviceId,
    url: 'https://listenbrainz.org',
    internetRequired: true,
    root: listenbrainzScrobbles,
    sources: listenbrainzSources,
    labels: {
        [Action.AddToLibrary]: 'Love on ListenBrainz',
        [Action.RemoveFromLibrary]: 'Unlove on ListenBrainz',
    },
    editablePlaylists: listenbrainzPlaylists,
    addToPlaylist,
    addUserData,
    canPin,
    canStore,
    compareForRating,
    createHistoryPager,
    createPlaylist,
    createSourceFromPin,
    editPlaylist,
    scrobble,
    store,
    updateNowPlaying,
    observeConnecting,
    observeConnectionLogging,
    observeIsLoggedIn,
    isConnected,
    isLoggedIn,
    login,
    logout,
    reconnect,
};

export default listenbrainz;

async function addUserData<T extends MediaObject>(items: readonly T[]): Promise<void> {
    items = items.filter((item) => item.inLibrary === undefined && canStore(item));
    if (items.length > 0) {
        const inLibrary = await listenbrainzApi.getInLibrary(items as readonly MediaItem[]);

        dispatchMetadataChanges(
            items.map((item, index) => ({
                match: (object: MediaObject) => listenbrainzApi.compareForRating(object, item),
                values: {inLibrary: inLibrary[index]},
            }))
        );
    }
}

function canPin(item: MediaObject): boolean {
    return item.itemType === ItemType.Playlist;
}

function canStore<T extends MediaObject>(item: T): boolean {
    return item.itemType === ItemType.Media && !!(item.recording_mbid || item.recording_msid);
}

function compareForRating<T extends MediaObject>(a: T, b: T): boolean {
    return listenbrainzApi.compareForRating(a, b);
}

function createHistoryPager(min_ts?: number, max_ts?: number): Pager<MediaItem> {
    return new ListenBrainzHistoryPager('listens', {min_ts, max_ts}, true);
}

async function addToPlaylist<T extends MediaItem>(
    playlist: MediaPlaylist,
    items: readonly T[]
): Promise<void> {
    return listenbrainzApi.addToPlaylist(playlist, items);
}

async function createPlaylist<T extends MediaItem>(
    name: string,
    options: CreatePlaylistOptions<T> = {}
): Promise<MediaPlaylist> {
    const {playlist_mbid} = await listenbrainzApi.createPlaylist(name, options);
    return {
        src: `${serviceId}:playlist:${playlist_mbid}`,
        title: name,
        itemType: ItemType.Playlist,
        pager: new SimplePager(),
        trackCount: 0,
    };
}

async function editPlaylist(playlist: MediaPlaylist): Promise<MediaPlaylist> {
    await listenbrainzApi.editPlaylist(playlist);
    return playlist;
}

function scrobble(listens: readonly Listen[]): Promise<void> {
    return listenbrainzApi.scrobble(listens);
}

async function store(item: MediaObject, inLibrary: boolean): Promise<void> {
    if (canStore(item)) {
        await listenbrainzApi.store(item as MediaItem, inLibrary);
    }
}

function updateNowPlaying(item: MediaItem): Promise<void> {
    return listenbrainzApi.updateNowPlaying(item);
}
