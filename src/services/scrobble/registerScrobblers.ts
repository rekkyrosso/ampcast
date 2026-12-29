import {mergeMap, tap} from 'rxjs';
import MediaService from 'types/MediaService';
import ServiceType from 'types/ServiceType';
import {isMiniPlayer, Logger} from 'utils';
import {addListen} from 'services/localdb/listens';
import {isScrobbler, observeMediaServices} from 'services/mediaServices';
import {observePlaybackEnd} from 'services/mediaPlayback/playback';
import registerPlaybackReporter from './registerPlaybackReporter';
import registerScrobbler from './registerScrobbler';

const registeredServices: Record<string, boolean> = {};

if (!isMiniPlayer) {
    const logger = new Logger('registerScrobblers');

    observePlaybackEnd()
        .pipe(mergeMap((state) => addListen(state)))
        .subscribe(logger);

    observeMediaServices()
        .pipe(
            mergeMap((services) => services),
            tap((service) => registerService(service))
        )
        .subscribe(logger);
}

function registerService(service: MediaService): void {
    if (!registeredServices[service.id]) {
        registeredServices[service.id] = true;

        switch (service.serviceType) {
            case ServiceType.DataService:
                if (isScrobbler(service)) {
                    registerScrobbler(service);
                }
                break;

            default:
                if (service.playbackReporter) {
                    registerPlaybackReporter(service.playbackReporter);
                }
        }
    }
}
