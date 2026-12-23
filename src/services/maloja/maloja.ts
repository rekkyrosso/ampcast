import MediaObject from 'types/MediaObject';
import MediaServiceId from 'types/MediaServiceId';
import ServiceType from 'types/ServiceType';
import DataService from 'types/DataService';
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
import {scrobble} from './malojaScrobbler';
import malojaSources, {malojaScrobbles} from './malojaSources';
import Credentials from './components/MalojaCredentials';
import malojaSettings from './malojaSettings';

const serviceId: MediaServiceId = 'maloja';

const maloja: DataService = {
    serviceType: ServiceType.DataService,
    id: serviceId,
    name: 'Maloja',
    icon: serviceId,
    url: 'https://github.com/krateng/maloja',
    canScrobble: true,
    get credentialsLocked() {
        return malojaSettings.credentialsLocked;
    },
    credentialsRequired: true,
    Components: {Credentials},
    root: malojaScrobbles,
    sources: malojaSources,
    compareForRating,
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

function compareForRating<T extends MediaObject>(a: T, b: T): boolean {
    return a.src === b.src;
}
