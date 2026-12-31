import type {Observable} from 'rxjs';
import {
    EMPTY,
    BehaviorSubject,
    Subject,
    combineLatest,
    delay,
    distinctUntilChanged,
    filter,
    map,
    skip,
    skipWhile,
    startWith,
    switchMap,
    take,
    tap,
    timer,
    withLatestFrom,
} from 'rxjs';
import MediaItem from 'types/MediaItem';
import MediaType from 'types/MediaType';
import NextVisualizerReason from 'types/NextVisualizerReason';
import PlaybackType from 'types/PlaybackType';
import Visualizer, {
    CoverArtVisualizer,
    FallbackVisualizer,
    NextVisualizer,
    NoVisualizer,
} from 'types/Visualizer';
import VisualizerFavorite from 'types/VisualizerFavorite';
import VisualizerProviderId from 'types/VisualizerProviderId';
import VisualizerSettings from 'types/VisualizerSettings';
import {browser, exists, getRandomValue, isMiniPlayer, Logger} from 'utils';
import audio, {audioSettings, observeAudioSettings} from 'services/audio';
import {getServiceFromSrc} from 'services/mediaServices';
import {
    getPlaybackState,
    observeCurrentItem,
    observePlaybackState,
} from 'services/mediaPlayback/playback';
import youtubeApi from 'services/youtube/youtubeApi';
import {
    getVisualizer,
    getVisualizers,
    loadVisualizers,
    observeVisualizersByProviderId,
} from './visualizerProviders';
import visualizerSettings, {observeVisualizerSettings} from './visualizerSettings';
import visualizerStore from './visualizerStore';

const logger = new Logger('visualizer');

interface ErrorRecord {
    providerId: VisualizerProviderId;
    count: number;
}

const errorRecord: ErrorRecord = {
    providerId: 'none',
    count: 0,
};

export const noVisualizer: NoVisualizer = {
    providerId: 'none',
    name: '',
};

const currentVisualizer$ = new BehaviorSubject<Visualizer>(noVisualizer);
const nextVisualizerReason$ = new Subject<NextVisualizerReason>();

export function observeCurrentVisualizer(): Observable<Visualizer> {
    return currentVisualizer$.pipe(
        distinctUntilChanged(
            (a: any, b: any) =>
                a.providerId === b.providerId && a.name === b.name && a.link === b.link
        )
    );
}

export function observeNextVisualizer(): Observable<NextVisualizer> {
    return observeCurrentVisualizer().pipe(
        withLatestFrom(observeNextVisualizerReason().pipe(startWith(undefined))),
        map(([visualizer, reason]) => ({...visualizer, reason}))
    );
}

export function observeVisualizerProvider(): Observable<VisualizerSettings['provider']> {
    return observeVisualizerSettings().pipe(
        map((settings) => settings.provider),
        distinctUntilChanged()
    );
}

export function getCurrentVisualizer(): Visualizer {
    return currentVisualizer$.value;
}

export function setCurrentVisualizer({
    providerId,
    name,
}: Pick<Visualizer, 'providerId' | 'name'>): void {
    currentVisualizer$.next(
        getVisualizer(providerId, name) || createNoVisualizer('not loaded', providerId, name)
    );
}

export function isFallbackVisualizer(
    visualizer: Visualizer | null
): visualizer is FallbackVisualizer {
    return (
        (visualizer?.providerId === 'none' || visualizer?.providerId === 'coverart') &&
        visualizer.name !== ''
    );
}

export function isProviderSupported(providerId: string, item: MediaItem): boolean {
    const [serviceId] = item.src.split(':');
    const spotifyAnalyserEnabled = visualizerSettings.spotifyAnalyserEnabled;

    switch (providerId) {
        case 'none':
        case 'random':
        case 'coverart':
            return true;

        case 'ambientvideo':
            return serviceId !== 'spotify' && serviceId !== 'apple';

        default:
            if (audioSettings.useSystemAudio) {
                return true;
            }
            if (serviceId === 'spotify') {
                return spotifyAnalyserEnabled;
            }
            return (
                item.playbackType !== PlaybackType.IFrame &&
                // For Safari.
                // If the Web Audio API is not supported for streaming media then we can't use a visualizer.
                (audio.streamingSupported ||
                    (item.playbackType !== PlaybackType.DASH &&
                        item.playbackType !== PlaybackType.HLS))
            );
    }
}

export function isVisualizerLoaded({providerId, name}: Visualizer | VisualizerFavorite): boolean {
    return !!getVisualizer(providerId, name);
}

export function isVisualizerSupported(
    visualizer: Visualizer | VisualizerFavorite,
    item: MediaItem
): boolean {
    return (
        isProviderSupported(visualizer.providerId, item) && !isVisualizerExcluded(visualizer, item)
    );
}

export function nextVisualizer(reason: NextVisualizerReason): void {
    nextVisualizerReason$.next(reason);
}

export function lockVisualizer(): void {
    visualizerSettings.lockedVisualizer = getCurrentVisualizer();
}

export function unlockVisualizer(): void {
    visualizerSettings.lockedVisualizer = null;
}

export function observeNextVisualizerReason(): Observable<NextVisualizerReason> {
    return nextVisualizerReason$;
}

function getNextVisualizer(reason: NextVisualizerReason): Visualizer {
    const currentVisualizer = getCurrentVisualizer();
    const state = getPlaybackState();
    const settings = visualizerSettings;
    const item = state.currentItem;

    if (state.miniPlayer && !isMiniPlayer) {
        return currentVisualizer;
    }

    if (!item || item.mediaType === MediaType.Video) {
        return noVisualizer;
    }

    if (
        reason === 'settings-changed' &&
        isVisualizerSupported(currentVisualizer, item) &&
        currentVisualizer.providerId === settings.provider
    ) {
        return currentVisualizer;
    }

    const [serviceId] = item.src.split(':');
    const isSpotify = serviceId === 'spotify';
    const isError = reason === 'error';
    const useSystemAudio = audioSettings.useSystemAudio;

    if (!useSystemAudio && item.playbackType === PlaybackType.IFrame && !isSpotify) {
        const iframe = getServiceFromSrc(item)?.iframeAudioPlayback;
        if (settings.provider === 'none') {
            return noVisualizer;
        } else if (iframe?.showContent) {
            return noVisualizer;
        } else if (iframe?.showCoverArt) {
            return getOrCreateVisualizer('coverart', '');
        }
    }

    const lockedVisualizer = settings.lockedVisualizer;
    if (lockedVisualizer) {
        const {providerId, name} = lockedVisualizer;
        if (isError) {
            return createNoVisualizer('error', providerId, name);
        } else if (isVisualizerSupported(lockedVisualizer, item)) {
            return getOrCreateVisualizer(providerId, name);
        } else {
            return createNoVisualizer('not supported', providerId, name);
        }
    }

    let providerId: VisualizerProviderId = 'none';

    if (reason === 'transition') {
        providerId = currentVisualizer.providerId;
    } else {
        switch (settings.provider) {
            case 'none':
                return noVisualizer;

            case 'favorites': {
                const favorites = visualizerStore.getFavorites();
                if (favorites.length === 0) {
                    return noVisualizer;
                }
                const currentFavorite = favorites.find(
                    (favorite) =>
                        favorite.providerId === currentVisualizer.providerId &&
                        favorite.name === currentVisualizer.name
                );
                const supportedFavorites = favorites.filter((favorite) =>
                    isVisualizerSupported(favorite, item)
                );
                if (supportedFavorites.length === 0) {
                    return createNoVisualizerFromList(
                        'not supported',
                        reason,
                        favorites,
                        currentFavorite
                    );
                }
                const loadedFavorites = supportedFavorites.filter((favorite) =>
                    isVisualizerLoaded(favorite)
                );
                if (loadedFavorites.length === 0) {
                    return createNoVisualizerFromList(
                        'not loaded',
                        reason,
                        supportedFavorites,
                        currentFavorite
                    );
                }
                const {providerId, name} = pickNextVisualizer(
                    reason,
                    loadedFavorites,
                    currentFavorite
                );
                return getOrCreateVisualizer(providerId, name);
            }

            case 'random': {
                const providerIds = getRandomProviderIds();
                if (providerIds.length === 0) {
                    return noVisualizer;
                }
                providerId = getRandomValue(
                    providerIds,
                    isError ? currentVisualizer.providerId : undefined
                );
                if (
                    reason === 'next-clicked' &&
                    providerId === currentVisualizer.providerId &&
                    getVisualizers(providerId).length === 1
                ) {
                    providerId = getRandomValue(providerIds, providerId);
                }
                break;
            }

            default:
                providerId = settings.provider;
        }
    }

    const visualizers = getVisualizers(providerId);
    if (visualizers.length === 0) {
        return createNoVisualizer('not loaded', providerId);
    }
    const supportedVisualizers = visualizers.filter((visualizer) =>
        isVisualizerSupported(visualizer, item)
    );
    if (supportedVisualizers.length === 0) {
        return createNoVisualizerFromList('not supported', reason, visualizers, currentVisualizer);
    }
    return pickNextVisualizer(reason, supportedVisualizers, currentVisualizer) || noVisualizer;
}

function pickNextVisualizer<T extends Visualizer | VisualizerFavorite>(
    reason: NextVisualizerReason,
    visualizers: readonly T[],
    currentVisualizer: T | undefined
): T {
    if (visualizers.length === 1) {
        return visualizers[0];
    }
    const {provider, useAmbientVideoSource} = visualizerSettings;
    if (
        reason === 'next-clicked' &&
        !(provider === 'random' || (provider === 'ambientvideo' && !useAmbientVideoSource))
    ) {
        const index = visualizers.findIndex((visualizer) => visualizer === currentVisualizer);
        if (index === visualizers.length - 1) {
            return visualizers[0];
        } else {
            return visualizers[index + 1];
        }
    } else {
        return getRandomValue(visualizers, currentVisualizer);
    }
}

function createNoVisualizer(
    reason: FallbackVisualizer['name'],
    providerId: VisualizerProviderId,
    name?: string
): Visualizer {
    if (reason === 'not supported' && visualizerSettings.fallbackProvider === 'coverart') {
        const coverart = getVisualizer('coverart', '') as CoverArtVisualizer;
        if (coverart) {
            return {...coverart, name: reason, link: {providerId, name}};
        }
    }
    return {providerId: 'none', name: reason, link: {providerId, name}};
}

function createNoVisualizerFromList<T extends Visualizer | VisualizerFavorite>(
    noVisualizerReason: FallbackVisualizer['name'],
    nextReason: NextVisualizerReason,
    visualizers: readonly T[],
    currentVisualizer: T | undefined
): Visualizer {
    const {providerId, name} = pickNextVisualizer(nextReason, visualizers, currentVisualizer);
    return createNoVisualizer(noVisualizerReason, providerId, name);
}

function getOrCreateVisualizer(providerId: VisualizerProviderId, name: string): Visualizer {
    let visualizer = getVisualizer(providerId, name);
    if (!visualizer) {
        if (providerId === 'ambientvideo' && youtubeApi.isVideoId(name)) {
            visualizer = youtubeApi.createAmbientVideo(name);
        } else {
            visualizer = createNoVisualizer('not loaded', providerId, name);
        }
    }
    return visualizer;
}

function getRandomProviderIds(): readonly VisualizerProviderId[] {
    const randomness = visualizerSettings.randomness;
    const providerIds = Object.keys(randomness) as VisualizerProviderId[];
    return providerIds.map((id) => Array(randomness[id]).fill(id)).flat();
}

function isVisualizerExcluded(
    visualizer: Visualizer | VisualizerFavorite,
    item: MediaItem
): boolean {
    if (audioSettings.useSystemAudio) {
        return false;
    } else {
        const [serviceId] = item.src.split(':');
        return serviceId === 'spotify' && !!visualizer.spotifyExcluded;
    }
}

// Load visualizers as soon as the playlist is not empty.
observeCurrentItem()
    .pipe(
        filter(exists),
        take(1),
        tap(() => loadVisualizers())
    )
    .subscribe(logger);

// New track.
observeCurrentItem()
    .pipe(
        skipWhile((item) => !item),
        distinctUntilChanged((a, b) => a?.id === b?.id && a?.mediaType === b?.mediaType),
        tap(() => nextVisualizer('new-media-item'))
    )
    .subscribe(logger);

if (browser.isElectron) {
    // Settings changed.
    observeAudioSettings()
        .pipe(
            skip(1),
            map((settings) => settings.useSystemAudio),
            distinctUntilChanged(),
            tap(() => nextVisualizer('settings-changed'))
        )
        .subscribe(logger);
}

// New providers/visualizers.
observeVisualizerProvider()
    .pipe(
        tap(() => nextVisualizer('new-provider')),
        switchMap((provider) =>
            provider === 'random' || provider === 'favorites'
                ? observeCurrentVisualizer().pipe(
                      switchMap((visualizer) =>
                          isFallbackVisualizer(visualizer) && visualizer.name === 'not loaded'
                              ? observeVisualizersByProviderId(visualizer.link.providerId).pipe(
                                    skipWhile((visualizers) => visualizers.length === 0),
                                    take(1)
                                )
                              : EMPTY
                      )
                  )
                : observeVisualizersByProviderId(provider).pipe(skip(1))
        ),
        distinctUntilChanged(),
        tap(() => nextVisualizer('new-visualizers'))
    )
    .subscribe(logger);

// Ampshader/Butterchurn transitions.
['ampshader', 'butterchurn'].forEach((providerId) => {
    const transitionDelay = `${providerId}TransitionDelay` as 'ampshaderTransitionDelay';

    combineLatest([
        observePlaybackState(),
        observeVisualizerProvider(),
        observeVisualizerSettings(),
    ])
        .pipe(
            map(
                ([state, provider, settings]) =>
                    !state.paused &&
                    state.currentTime > 0 &&
                    (provider === providerId || provider === 'random') &&
                    !settings.lockedVisualizer &&
                    settings[transitionDelay] > 10 // Otherwise it changes too quickly.
            ),
            distinctUntilChanged(),
            switchMap((canTransition) =>
                canTransition
                    ? observeCurrentVisualizer().pipe(
                          withLatestFrom(observeVisualizerSettings()),
                          map(([visualizer, settings]) =>
                              visualizer.providerId === providerId ? settings[transitionDelay] : 0
                          ),
                          switchMap((delay) => (delay ? timer(delay * 1000) : EMPTY)),
                          tap(() => nextVisualizer('transition'))
                      )
                    : EMPTY
            )
        )
        .subscribe(logger);
});

observeNextVisualizerReason()
    .pipe(
        delay(16), // Allow interstitial static to appear
        withLatestFrom(currentVisualizer$), // `observeCurrentVisualizer` hides repeated errors.
        tap(([reason, {providerId}]) => {
            if (reason === 'error') {
                if (errorRecord.providerId === providerId) {
                    errorRecord.count++;
                } else {
                    errorRecord.providerId = providerId;
                    errorRecord.count = 1;
                }
            } else {
                errorRecord.providerId = providerId;
                errorRecord.count = 0;
            }
        }),
        map(([reason]) => getNextVisualizer(reason)),
        map((visualizer) => {
            // Prevent further errors.
            if (errorRecord.providerId === visualizer.providerId && errorRecord.count >= 3) {
                errorRecord.providerId = 'none';
                errorRecord.count = 0;
                return createNoVisualizer('error', visualizer.providerId, visualizer.name);
            }
            return visualizer;
        }),
        tap((visualizer) => currentVisualizer$.next(visualizer))
    )
    .subscribe(logger);
