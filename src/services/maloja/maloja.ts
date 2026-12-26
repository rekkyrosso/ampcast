import Listen from 'types/Listen';
import MediaItem from 'types/MediaItem';
import MediaObject from 'types/MediaObject';
import Scrobbler from 'types/Scrobbler';
import {ScrobblerId} from 'types/MediaServiceId';
import Pager from 'types/Pager';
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

function scrobble(listens: readonly Listen[]): Promise<void> {
    return malojaApi.scrobble(listens);
}
