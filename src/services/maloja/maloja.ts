import ItemType from 'types/ItemType';
import Listen from 'types/Listen';
import MediaItem from 'types/MediaItem';
import MediaObject from 'types/MediaObject';
import Pager from 'types/Pager';
import Scrobbler from 'types/Scrobbler';
import {ScrobblerId} from 'types/MediaServiceId';
import ServiceType from 'types/ServiceType';
import Thumbnail from 'types/Thumbnail';
import {
    observeConnecting,
    observeConnectionLogging,
    observeIsLoggedIn,
    isConnected,
    isLoggedIn,
    login,
    logout,
    reconnect,
} from './malojaAuth';
import malojaApi from './malojaApi';
import malojaSettings from './malojaSettings';
import malojaSources, {malojaScrobbles} from './malojaSources';
import MalojaHistoryPager from './MalojaHistoryPager';
import ServerSettings from './components/MalojaServerSettings';

const serviceId: ScrobblerId = 'maloja';

const maloja: Scrobbler = {
    serviceType: ServiceType.DataService,
    id: serviceId,
    name: 'Maloja',
    icon: serviceId,
    url: 'https://github.com/krateng/maloja',
    get host() {
        return malojaSettings.host;
    },
    root: malojaScrobbles,
    sources: malojaSources,
    Components: {ServerSettings},
    addMetadata,
    compareForRating,
    createHistoryPager,
    getServerInfo,
    getThumbnails,
    scrobble,
    observeConnecting,
    observeConnectionLogging,
    observeIsLoggedIn,
    isConnected,
    isLoggedIn,
    login,
    logout,
    reconnect,
};

export default maloja;

function addMetadata<T extends MediaObject>(item: T): Promise<T> {
    return malojaApi.addMetadata(item);
}

function compareForRating<T extends MediaObject>(a: T, b: T): boolean {
    return a.src === b.src;
}

function createHistoryPager(from?: number, to?: number): Pager<MediaItem> {
    return new MalojaHistoryPager({from, to});
}

function getServerInfo(): Promise<Record<string, string>> {
    return malojaApi.getServerInfo();
}

async function getThumbnails(item: MediaObject): Promise<readonly Thumbnail[] | undefined> {
    if (item.itemType === ItemType.Media) {
        const album = await malojaApi.getAlbumInfo(item.albumArtists, item.album);
        return album ? malojaApi.getThumbnails(`album_id=${album.id}`) : undefined;
    }
}

function scrobble(listens: readonly Listen[]): Promise<void> {
    return malojaApi.scrobble(listens);
}
