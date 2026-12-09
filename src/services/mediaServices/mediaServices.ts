import type {Observable} from 'rxjs';
import {
    BehaviorSubject,
    distinctUntilChanged,
    filter,
    firstValueFrom,
    map,
    merge,
    mergeMap,
    of,
    race,
    skipWhile,
    switchMap,
    take,
    tap,
    timer,
} from 'rxjs';
import Browsable from 'types/Browsable';
import DataService from 'types/DataService';
import MediaItem from 'types/MediaItem';
import MediaObject from 'types/MediaObject';
import MediaService from 'types/MediaService';
import MediaServiceId, {ScrobblerId} from 'types/MediaServiceId';
import PersonalMediaService from 'types/PersonalMediaService';
import PublicMediaService from 'types/PublicMediaService';
import ServiceType from 'types/ServiceType';
import {loadLibrary, Logger} from 'utils';
import {isServiceDisabled} from './buildConfig';
import {isSourceVisible, observeSourceVisibility} from './servicesSettings';

const logger = new Logger('mediaServices');

const services$ = new BehaviorSubject<readonly MediaService[]>([]);

export function observeMediaServices(): Observable<readonly MediaService[]> {
    return services$;
}

export function observeEnabledServices(): Observable<readonly MediaService[]> {
    return observeMediaServices().pipe(
        map((services) => services.filter((service) => !isServiceDisabled(service)))
    );
}

export function observeIsLoggedIn(service: MediaService | string): Observable<boolean> {
    const id = typeof service === 'string' ? service : service.id;
    return observeMediaServices().pipe(
        map((services) => services.find((service) => service.id === id)),
        switchMap((service) => (service ? service.observeIsLoggedIn() : of(false))),
        distinctUntilChanged()
    );
}

export function getEnableServices(): readonly MediaService[] {
    return services$.value.filter((service) => !isServiceDisabled(service));
}

export function getServices(): readonly MediaService[] {
    return services$.value;
}

export async function loadMediaServices(): Promise<void> {
    if (getServices().length === 0) {
        await loadLibrary('media-services');
        const {services} = await import(
            /* webpackMode: "weak" */
            './all'
        );
        // Don't emit twice.
        if (getServices().length === 0) {
            services$.next(services);
        }
    }
}
export function getBrowsableServices(): readonly Browsable<MediaService>[];
export function getBrowsableServices<T extends MediaService>(
    serviceType: T['serviceType']
): readonly Browsable<T>[];
export function getBrowsableServices<T extends MediaService = MediaService>(
    serviceType?: T['serviceType']
): readonly Browsable<T>[] {
    return getEnabledServices()
        .filter((service): service is Browsable<T> => !!service.root)
        .filter((service) =>
            serviceType === undefined ? true : service.serviceType === serviceType
        );
}

// Available to most users but may be hidden by settings or build configuration.
export function getEnabledServices(): readonly MediaService[] {
    return getServices().filter((service) => !isServiceDisabled(service));
}

export function observePersonalMediaLibraryIdChanges(): Observable<void> {
    return observeMediaServices().pipe(
        map((services) => services.filter(isPersonalMediaService)),
        map((services) => services.filter((service) => !!service.observeLibraryId)),
        switchMap((services) => merge(...services.map((service) => service.observeLibraryId!()))),
        map(() => undefined)
    );
}

export function getDataServices(): readonly DataService[] {
    return getEnabledServices().filter(isDataService);
}

export function getMediaLookupServices(): readonly MediaService[] {
    return getEnabledServices().filter(
        (service) => service.serviceType !== ServiceType.DataService && !!service.lookup
    );
}

export function getPersonalMediaServices(): readonly PersonalMediaService[] {
    return getEnabledServices().filter(isPersonalMediaService);
}

export function getPlayableServices(): readonly MediaService[] {
    return getEnabledServices().filter((service) => !isDataService(service));
}

export function getPublicMediaServices(): readonly PublicMediaService[] {
    return getEnabledServices().filter(isPublicMediaService);
}

export function getScrobblers(): readonly (DataService & {readonly id: ScrobblerId})[] {
    return getDataServices().filter(
        (service): service is DataService & {readonly id: ScrobblerId} => !!service.canScrobble
    );
}

export function getService<T extends MediaService>(serviceId: string): T | undefined {
    return getServices().find<T>((service): service is T => service.id === serviceId);
}

export function getServiceFromPath(path: string): MediaService | undefined {
    const [a, b] = path.split('/');
    const serviceId = a === 'pins' ? b : a;
    return getService(serviceId);
}

export function getServiceFromSrc({src}: {src?: string} = {}): MediaService | undefined {
    const [serviceId] = String(src).split(':');
    return getService(serviceId);
}

export function hasPlayableSrc(item: Pick<MediaItem, 'src' | 'blob' | 'blobUrl'>): boolean {
    if (item) {
        return item.src.startsWith('blob:')
            ? !!(item.blob || item.blobUrl)
            : isPlayableSrc(item.src);
    } else {
        return false;
    }
}

export function isDataService(service: MediaService): service is DataService {
    return isMediaServiceType(service, ServiceType.DataService);
}

export function isMediaService(service: any): service is MediaService {
    return service ? 'serviceType' in service : false;
}

export function isPersonalMedia(item: MediaObject): boolean {
    // Internet radio tracks are considered personal media despite coming from a public media service.
    return (
        getServiceFromSrc(item)?.serviceType === ServiceType.PersonalMedia ||
        isInternetRadioTrack(item)
    );
}

export function isPersonalMediaService(service: MediaService): service is PersonalMediaService {
    return isMediaServiceType(service, ServiceType.PersonalMedia);
}

enum Playability {
    Never = 0,
    Always = 1,
    LoggedIn = 2,
    RadioOnly = 3,
}

const playabilityByServiceId: Record<
    MediaServiceId | 'blob' | 'file' | 'http' | 'https',
    Playability
> = {
    // Always playable.
    blob: Playability.Always,
    file: Playability.Always,
    http: Playability.Always,
    https: Playability.Always,
    'internet-radio': Playability.Always,
    mixcloud: Playability.Always,
    soundcloud: Playability.Always,
    youtube: Playability.Always,
    // Playable if logged in.
    airsonic: Playability.LoggedIn,
    ampache: Playability.LoggedIn,
    apple: Playability.LoggedIn,
    bandcamp: Playability.LoggedIn,
    emby: Playability.LoggedIn,
    gonic: Playability.LoggedIn,
    ibroadcast: Playability.LoggedIn,
    jellyfin: Playability.LoggedIn,
    navidrome: Playability.LoggedIn,
    plex: Playability.LoggedIn,
    spotify: Playability.LoggedIn,
    subsonic: Playability.LoggedIn,
    tidal: Playability.LoggedIn,
    // Radio only (via lookup services).
    lastfm: Playability.RadioOnly,
    // Not playable.
    localdb: Playability.Never,
    listenbrainz: Playability.Never,
    sonosphere: Playability.Never,
};

export function isPlayableSrc(src: string, immediate?: boolean): boolean {
    if (src) {
        const [serviceId, type, id] = String(src).split(':');
        const playability =
            playabilityByServiceId[serviceId as MediaServiceId] || Playability.Never;
        if (playability === Playability.Never) {
            return false;
        }
        if (playability === Playability.RadioOnly) {
            return type === 'artist-radio';
        }
        if (playability === Playability.Always) {
            if (serviceId === 'internet-radio') {
                return type === 'station';
            } else {
                return /^(blob|file|https?)$/.test(serviceId) ? true : !!(type && id);
            }
        }
        // Playable service.
        if (type && id) {
            if (!immediate) {
                return true;
            }
            const service = getService(serviceId);
            return !!service && service.isLoggedIn();
        }
    }
    return false;
}

export function isPublicMedia(item: MediaObject): boolean {
    // Internet radio tracks are considered personal media despite coming from a public media service.
    return (
        getServiceFromSrc(item)?.serviceType === ServiceType.PublicMedia &&
        !isInternetRadioTrack(item)
    );
}

export function isPublicMediaService(service: MediaService): service is PublicMediaService {
    return isMediaServiceType(service, ServiceType.PublicMedia);
}

export function isBranded(service: MediaService): boolean {
    return ['apple', 'spotify', 'youtube'].includes(service.id);
}

export function isScrobbler(service: MediaService): boolean {
    return isDataService(service) && !!service.canScrobble;
}

export async function waitForLogin(
    service: MediaService | string,
    timeout: number
): Promise<boolean> {
    if (timeout) {
        const isLoggedIn$ = observeMediaServices().pipe(
            skipWhile((services) => services.length === 0),
            map(() => (typeof service === 'string' ? getService(service) : service)),
            switchMap((service) => (service ? service.observeIsLoggedIn() : of(true))),
            filter((isLoggedIn) => isLoggedIn)
        );
        const timeout$ = timer(timeout).pipe(map(() => false));
        const isLoggedIn = await firstValueFrom(race(isLoggedIn$, timeout$));
        return isLoggedIn;
    } else {
        const mediaService = typeof service === 'string' ? getService(service) : service;
        return mediaService?.isLoggedIn() ?? true;
    }
}

function isInternetRadioTrack(item: MediaObject): boolean {
    return item.src.startsWith('internet-radio:track:');
}

function isMediaServiceType(service: MediaService, type: ServiceType): boolean {
    return isMediaService(service) && service.serviceType === type;
}

// Reconnect on startup.
observeEnabledServices()
    .pipe(
        skipWhile((services) => services.length === 0),
        take(1),
        mergeMap((services) => services),
        filter(
            (service) =>
                isSourceVisible(service) && !isServiceDisabled(service) && service.isConnected()
        ),
        // It's better not to do this async.
        tap((service) => service.reconnect?.())
    )
    .subscribe(logger);

// Disconnect services when they are hidden.
observeMediaServices()
    .pipe(
        switchMap((services) => services),
        mergeMap((service) =>
            observeSourceVisibility(service).pipe(
                tap((visible) => {
                    if (service.isConnected() && !visible) {
                        service.logout();
                    }
                })
            )
        )
    )
    .subscribe(logger);

// Disconnect services if they are disabled (docker mainly).
observeMediaServices()
    .pipe(
        skipWhile((services) => services.length === 0),
        take(1),
        mergeMap((services) => services),
        filter((service) => isServiceDisabled(service) && service.isConnected()),
        tap((service) => service.logout())
    )
    .subscribe(logger);

// Connectivity logging.
observeMediaServices()
    .pipe(
        switchMap((services) => services),
        mergeMap((service) =>
            service.observeIsLoggedIn().pipe(
                skipWhile((isLoggedIn) => !isLoggedIn),
                tap((isLoggedIn) => logger.log(`${service.id} ${isLoggedIn ? '' : 'dis'}connected`))
            )
        )
    )
    .subscribe(logger);
