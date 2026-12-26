import {Writable} from 'type-fest';
import ItemType from 'types/ItemType';
import Action from 'types/Action';
import Listen from 'types/Listen';
import MediaItem from 'types/MediaItem';
import MediaObject from 'types/MediaObject';
import Pager from 'types/Pager';
import Scrobbler from 'types/Scrobbler';
import {ScrobblerId} from 'types/MediaServiceId';
import ServiceType from 'types/ServiceType';
import actionsStore from 'services/actions/actionsStore';
import {getTextFromHtml} from 'utils';
import {localeCompare} from 'services/metadata';
import lastfmApi from './lastfmApi';
import {
    observeConnecting,
    observeConnectionLogging,
    observeIsLoggedIn,
    isConnected,
    isLoggedIn,
    login,
    logout,
    reconnect,
} from './lastfmAuth';
import LastFmArtistRadioPager from './LastFmArtistRadioPager';
import lastfmSettings from './lastfmSettings';
import lastfmSources, {lastfmScrobbles} from './lastfmSources';
import Credentials from './components/LastFmCredentials';
import Login from './components/LastFmLogin';
import LastFmHistoryPager from './LastFmHistoryPager';

const serviceId: ScrobblerId = 'lastfm';

const lastfm: Scrobbler = {
    id: serviceId,
    name: 'last.fm',
    icon: serviceId,
    url: 'https://www.last.fm',
    credentialsUrl: 'https://www.last.fm/api/account/create',
    serviceType: ServiceType.DataService,
    internetRequired: true,
    Components: {Credentials, Login},
    get credentialsLocked(): boolean {
        return lastfmSettings.credentialsLocked;
    },
    credentialsRequired: true,
    root: lastfmScrobbles,
    sources: lastfmSources,
    labels: {
        [Action.AddToLibrary]: 'Love on last.fm',
        [Action.RemoveFromLibrary]: 'Unlove on last.fm',
    },
    addMetadata,
    canStore,
    compareForRating,
    createHistoryPager,
    createRadioPager,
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

export default lastfm;

function canStore<T extends MediaObject>(item: T): boolean {
    return item.itemType === ItemType.Media && !!item.title && !!item.artists?.[0];
}

function compareForRating<T extends MediaObject>(a: T, b: T): boolean {
    const [aService] = a.src.split(':');
    const [bService] = b.src.split(':');

    if (aService !== bService) {
        return false;
    }

    switch (a.itemType) {
        case ItemType.Media:
            return (
                a.itemType === b.itemType &&
                !!a.title &&
                !!a.artists?.[0] &&
                compareString(a.title, b.title) &&
                compareString(a.artists?.[0], b.artists?.[0])
            );

        default:
            return false;
    }
}

function compareString(a: string, b = ''): boolean {
    return localeCompare(a, b) === 0;
}

function createHistoryPager(from?: number, to?: number): Pager<MediaItem> | undefined {
    return lastfmApi.fullAccess ? new LastFmHistoryPager('listens', {from, to}) : undefined;
}

function createRadioPager(item: MediaItem): Pager<MediaItem> {
    return new LastFmArtistRadioPager(item);
}

async function addMetadata<T extends MediaObject>(item: T): Promise<T> {
    if (
        item.itemType === ItemType.Media &&
        (item.inLibrary === undefined || item.description === undefined)
    ) {
        const {title, artists: [artist] = []} = item;
        const trackInfo = await lastfmApi.getTrackInfo(title, artist, {
            username: lastfmSettings.userId,
        });
        if (!trackInfo) {
            return {
                ...item,
                inLibrary: item.inLibrary || false,
                description: item.description || '',
            };
        }
        const metadata: Partial<Writable<MediaItem>> = {};
        const {album, wiki} = trackInfo;
        if (album) {
            metadata.album = album.title;
            metadata.albumArtists = album.artist ? [album.artist] : undefined;
            if (!item.thumbnails) {
                metadata.thumbnails = lastfmApi.createThumbnails(album.image);
            }
        }
        metadata.description = getTextFromHtml(wiki?.content || wiki?.summary);
        if (!item.year && wiki) {
            metadata.year = wiki.published
                ? new Date(wiki.published).getFullYear() || undefined
                : undefined;
        }
        return {
            ...item,
            ...metadata,
            inLibrary: actionsStore.getInLibrary(item, !!Number(trackInfo.userloved)),
            playCount: Number(trackInfo.userplaycount) || 0,
            globalPlayCount: Number(trackInfo.playcount) || 0,
        };
    } else if (item.itemType === ItemType.Album && item.description === undefined) {
        const albumInfo = await lastfmApi.getAlbumInfo(item.title, item.artists?.[0]);
        const wiki = albumInfo?.wiki;
        const description = getTextFromHtml(wiki?.content || wiki?.summary);
        return {...item, description};
    } else if (item.itemType === ItemType.Artist && item.description === undefined) {
        const artistInfo = await lastfmApi.getArtistInfo(item.title);
        const bio = artistInfo?.bio;
        const description = getTextFromHtml(bio?.content || bio?.summary);
        return {...item, description};
    }
    return item;
}

function scrobble(listens: readonly Listen[]): Promise<void> {
    return lastfmApi.scrobble(listens);
}

async function store(item: MediaObject, inLibrary: boolean): Promise<void> {
    if (item.itemType === ItemType.Media) {
        const {title: track, artists = []} = item;
        const artist = artists[0];
        if (track && artist) {
            await lastfmApi.post({
                method: inLibrary ? 'track.love' : 'track.unlove',
                track,
                artist,
            });
        }
    }
}

function updateNowPlaying(item: MediaItem): Promise<void> {
    return lastfmApi.updateNowPlaying(item);
}
