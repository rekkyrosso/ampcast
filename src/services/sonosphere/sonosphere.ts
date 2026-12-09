import DataService from 'types/DataService';
import MediaItem from 'types/MediaItem';
import MediaServiceId from 'types/MediaServiceId';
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
} from './sonosphereAuth';
import sonosphereApi from './sonosphereApi';
import {scrobble} from './sonosphereScrobbler';
import sonosphereScrobbles from './sonosphereSources';

const serviceId: MediaServiceId = 'sonosphere';

const sonosphere: DataService = {
    serviceType: ServiceType.DataService,
    id: serviceId,
    name: 'Sonosphere',
    icon: serviceId,
    url: 'https://sonosphere.fm',
    canScrobble: true,
    internetRequired: true,
    root: sonosphereScrobbles,
    compareForRating: () => false,
    getThumbnails(
        item: MediaItem,
        signal?: AbortSignal
    ): Promise<readonly Thumbnail[] | undefined> {
        return sonosphereApi.getThumbnails(item, signal);
    },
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

export default sonosphere;
