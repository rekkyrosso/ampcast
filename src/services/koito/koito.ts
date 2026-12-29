import Listen from 'types/Listen';
import MediaItem from 'types/MediaItem';
import MediaObject from 'types/MediaObject';
import Pager from 'types/Pager';
import Scrobbler from 'types/Scrobbler';
import {ScrobblerId} from 'types/MediaServiceId';
import ServiceType from 'types/ServiceType';
import {
    observeConnecting,
    observeConnectionLogging,
    observeIsLoggedIn,
    isConnected,
    isLoggedIn,
    login,
    logout,
    reconnect,
} from './koitoAuth';
import koitoApi from './koitoApi';
import koitoSettings from './koitoSettings';
import koitoSources, {koitoScrobbles} from './koitoSources';
import KoitoHistoryPager from './KoitoHistoryPager';
import ServerSettings from './components/KoitoServerSettings';

const serviceId: ScrobblerId = 'koito';

const koito: Scrobbler = {
    serviceType: ServiceType.DataService,
    id: serviceId,
    name: 'Koito',
    icon: serviceId,
    url: 'https://koito.io/',
    get host() {
        return koitoSettings.host;
    },
    root: koitoScrobbles,
    sources: koitoSources,
    Components: {ServerSettings},
    compareForRating,
    createHistoryPager,
    scrobble,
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

export default koito;

function compareForRating<T extends MediaObject>(a: T, b: T): boolean {
    return a.src === b.src;
}

function createHistoryPager(from?: number, to?: number): Pager<MediaItem> {
    return new KoitoHistoryPager({from, to});
}

function scrobble(listens: readonly Listen[]): Promise<void> {
    return koitoApi.scrobble(listens);
}

function updateNowPlaying(item: MediaItem): Promise<void> {
    return koitoApi.updateNowPlaying(item);
}
