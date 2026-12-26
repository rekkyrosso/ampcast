import type {Observable} from 'rxjs';
import CreatePlaylistOptions from 'types/CreatePlaylistOptions';
import FilterType from 'types/FilterType';
import ItemType from 'types/ItemType';
import LinearType from 'types/LinearType';
import Lyrics from 'types/Lyrics';
import MediaItem from 'types/MediaItem';
import MediaFilter from 'types/MediaFilter';
import MediaObject from 'types/MediaObject';
import MediaPlaylist from 'types/MediaPlaylist';
import MediaServiceId from 'types/MediaServiceId';
import MediaType from 'types/MediaType';
import Pager from 'types/Pager';
import PersonalMediaLibrary from 'types/PersonalMediaLibrary';
import PersonalMediaService from 'types/PersonalMediaService';
import PlaybackData from 'types/PlaybackData';
import ServiceType from 'types/ServiceType';
import {exists, getMediaObjectId, Logger} from 'utils';
import actionsStore from 'services/actions/actionsStore';
import {createRadioStation} from 'services/mediaServices/mediaSources';
import fetchFirstPage from 'services/pagers/fetchFirstPage';
import {createLookupFromTitle, findMatches} from 'services/metadata';
import SimpleMediaPager from 'services/pagers/SimpleMediaPager';
import SimplePager from 'services/pagers/SimplePager';
import WrappedPager from 'services/pagers/WrappedPager';
import {
    observeConnecting,
    observeConnectionLogging,
    observeIsLoggedIn,
    isConnected,
    isLoggedIn,
    login,
    logout,
    reconnect,
} from './plexAuth';
import plexApi from './plexApi';
import PlexPager from './PlexPager';
import PlexRadioPager from './PlexRadioPager';
import plexPlaybackReporter from './plexPlaybackReporter';
import plexSettings from './plexSettings';
import plexSources, {
    createSearchPager,
    createSourceFromObject,
    createSourceFromPin,
    plexEditablePlaylists,
    plexSearch,
} from './plexSources';
import ServerSettings from './components/PlexServerSettings';
import {createMediaObject, getMediaAlbums} from './plexUtils';

const serviceId: MediaServiceId = 'plex';

const logger = new Logger(serviceId);

const plex: PersonalMediaService = {
    id: serviceId,
    name: 'Plex',
    icon: serviceId,
    url: 'https://www.plex.tv',
    serviceType: ServiceType.PersonalMedia,
    browsable: true,
    playbackReporter: plexPlaybackReporter,
    Components: {ServerSettings},
    get internetRequired() {
        return plexSettings.internetRequired;
    },
    root: plexSearch,
    sources: plexSources,
    editablePlaylists: plexEditablePlaylists,
    starRatingIncrement: 0.5,
    get audioLibraries(): readonly PersonalMediaLibrary[] {
        return plexSettings.audioLibraries;
    },
    get host(): string {
        return plexSettings.host;
    },
    get libraryId(): string {
        return plexSettings.libraryId;
    },
    set libraryId(libraryId: string) {
        plexSettings.libraryId = libraryId;
    },
    get libraries(): readonly PersonalMediaLibrary[] {
        return plexSettings.libraries;
    },
    set libraries(libraries: readonly PersonalMediaLibrary[]) {
        plexSettings.libraries = libraries;
    },
    observeLibraryId(): Observable<string> {
        return plexSettings.observeLibraryId();
    },
    addMetadata,
    addToPlaylist,
    canPin,
    canRate,
    compareForRating,
    createPlaylist,
    createRadioPager,
    createRelatedItemsPager,
    createSongsPager,
    createSourceFromObject,
    createSourceFromPin,
    editPlaylist,
    getFilters,
    getLyrics,
    getMediaObject,
    getPlayableUrl,
    getPlaybackData,
    getServerInfo,
    getThumbnailUrl,
    lookup,
    rate,
    observeConnecting,
    observeConnectionLogging,
    observeIsLoggedIn,
    isConnected,
    isLoggedIn,
    login,
    logout,
    reconnect,
};

export default plex;

function compareForRating<T extends MediaObject>(a: T, b: T): boolean {
    return a.src === b.src;
}

function canPin(item: MediaObject): boolean {
    return item.itemType === ItemType.Playlist;
}

function canRate<T extends MediaObject>(item: T): boolean {
    if (item.synthetic) {
        return false;
    }
    switch (item.itemType) {
        case ItemType.Album:
        case ItemType.Artist:
            return true;

        case ItemType.Media:
            return item.mediaType === MediaType.Audio && item.linearType !== LinearType.Station;

        default:
            return false;
    }
}

async function addToPlaylist<T extends MediaItem>(
    playlist: MediaPlaylist,
    items: readonly T[]
): Promise<void> {
    return plexApi.addToPlaylist(playlist, items);
}

async function createPlaylist<T extends MediaItem>(
    name: string,
    {description = '', items = []}: CreatePlaylistOptions<T> = {}
): Promise<MediaPlaylist> {
    const playlist = await plexApi.createPlaylist(name, description, items);
    return {
        src: `${serviceId}:playlist:${playlist.ratingKey}`,
        title: name,
        itemType: ItemType.Playlist,
        pager: new SimplePager(),
        trackCount: items.length,
    };
}

function createRadioPager(item: MediaItem): Pager<MediaItem> {
    if (item.linearType !== LinearType.Station) {
        throw Error('Not supported');
    }
    const [, type, ratingKey] = item.src.split(':');
    return type === 'song-radio'
        ? new SimpleMediaPager(async () => {
              const item = await getMediaObject<MediaItem>(`plex:track:${ratingKey}`);
              const pager = new PlexPager<MediaItem>({
                  path: `/library/metadata/${ratingKey}/nearest`,
                  params: {maxDistance: 0.5},
              });
              try {
                  let items = await fetchFirstPage(pager);
                  const duplicates = findMatches(items, item);
                  items = items.filter((item) => !duplicates.includes(item));
                  return [item, ...items];
              } catch (err) {
                  logger.info('createRadioPager');
                  logger.error(err);
                  return [item];
              }
          })
        : new PlexRadioPager(item.src);
}

function createRelatedItemsPager<T extends MediaObject>(item: T): Pager<T> | undefined {
    const ratingKey = getMediaObjectId(item);
    switch (item.itemType) {
        case ItemType.Album:
            if (plexSettings.sonicAnalysis) {
                return new PlexPager<T>({
                    path: `/library/metadata/${ratingKey}/nearest`,
                    params: {maxDistance: 0.5},
                });
            }
            break;

        case ItemType.Artist:
            return new PlexPager<T>({
                path: `/library/metadata/${ratingKey}/similar`,
            });
    }
}

function createSongsPager(item: MediaItem): Pager<MediaItem> {
    const songsPager = new SimpleMediaPager(async () => [item]);
    if (item.mediaType === MediaType.Video) {
        return songsPager;
    } else {
        const radiosPager = new SimpleMediaPager(async () => {
            const id = getMediaObjectId(item);
            const radio = createRadioStation({
                src: `${serviceId}:song-radio:${id}`,
                title: `${item.title} - Radio`,
                thumbnails: item.thumbnails,
            });
            return [radio];
        });
        const audiosPager = plexSettings.sonicAnalysis
            ? new WrappedPager(undefined, songsPager, radiosPager)
            : songsPager;
        const artistLink = item.links?.artists?.[0];
        if (artistLink) {
            const videosPager = new SimpleMediaPager<MediaItem>(async () => {
                const [, , artistId] = artistLink.split(':');
                const artistVideosPager = new PlexPager<MediaItem>({
                    path: `/library/metadata/${artistId}/extras`,
                });
                const artistVideos = await fetchFirstPage(artistVideosPager);
                const lookupItemsMap = new Map<MediaItem | null, MediaItem>(
                    artistVideos.map((video) => [createLookupFromTitle(video.title), video])
                );
                const lookupVideos = [...lookupItemsMap.keys()].filter(exists);
                const matches = findMatches(lookupVideos, item);
                return matches.map((lookup) => lookupItemsMap.get(lookup)!);
            });
            return new WrappedPager(undefined, audiosPager, videosPager);
        } else {
            return audiosPager;
        }
    }
}

async function editPlaylist(playlist: MediaPlaylist): Promise<MediaPlaylist> {
    await plexApi.editPlaylist(playlist);
    return playlist;
}

async function getFilters(
    filterType: FilterType,
    itemType: ItemType
): Promise<readonly MediaFilter[]> {
    return plexApi.getFilters(filterType, itemType);
}

async function getLyrics(item: MediaItem): Promise<Lyrics | null> {
    const ratingKey = getMediaObjectId(item);
    const [track] = await plexApi.getMetadata<plex.Track>([ratingKey]);
    const lyricsStream = track.Media?.[0]?.Part?.[0]?.Stream?.find(
        (stream) => stream.streamType === 4
    );
    if (lyricsStream) {
        const key = (lyricsStream as any).key; // TODO: Improve types.
        const lyrics = plexApi.getLyrics(key);
        return lyrics;
    }
    return null;
}

async function addMetadata<T extends MediaObject>(item: T): Promise<T> {
    if (!canRate(item) || item.rating !== undefined) {
        return item;
    }
    const rating = actionsStore.getRating(item);
    if (rating !== undefined) {
        return {...item, rating};
    }
    const ratingKey = getMediaObjectId(item);
    const [plexItem] = await plexApi.getMetadata<plex.RatingObject>([ratingKey]);
    return {...item, rating: Math.round((plexItem.userRating || 0) / 2)};
}

async function getMediaObject<T extends MediaObject>(src: string): Promise<T> {
    const [, type, ratingKey] = src.split(':');
    const [object] = await plexApi.getMetadata([ratingKey]);
    if (type === 'track') {
        const [album] = await getMediaAlbums([object]);
        return createMediaObject<MediaItem>(object, album) as T;
    } else {
        return createMediaObject<T>(object);
    }
}

function getPlayableUrl(item: MediaItem): string {
    return plexApi.getPlayableUrl(item);
}

async function getPlaybackData(item: MediaItem): Promise<PlaybackData> {
    const playbackType = await plexApi.getPlaybackType(item);
    return {playbackType};
}

async function getServerInfo(): Promise<Record<string, string>> {
    let server = plexSettings.server;
    if (server) {
        const servers = await plexApi.getServers();
        server = servers.find((s) => s.id === server!.id) || server;
        return {
            'Server type': server.product || '',
            'Server version': server.productVersion?.replace(/-.*$/, '') || '',
        };
    } else {
        return {};
    }
}

function getThumbnailUrl(url: string): string {
    return url.replace('{plex-token}', plexSettings.accessToken);
}

async function lookup(
    artist: string,
    title: string,
    limit = 10,
    timeout?: number
): Promise<readonly MediaItem[]> {
    if (!artist || !title) {
        return [];
    }
    return fetchFirstPage(
        createSearchPager<MediaItem>(ItemType.Media, `${artist} ${title}`, undefined, {
            pageSize: limit,
            maxSize: limit,
            passive: true,
        }),
        {timeout}
    );
}

async function rate(item: MediaObject, rating: number): Promise<void> {
    await plexApi.fetch({
        path: '/:/rate',
        method: 'PUT',
        params: {
            key: getMediaObjectId(item),
            identifier: 'com.plexapp.plugins.library',
            rating: rating * 2 || -1,
        },
    });
}
