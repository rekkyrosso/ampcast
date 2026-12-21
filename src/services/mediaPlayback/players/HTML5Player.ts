import type {Observable} from 'rxjs';
import {
    EMPTY,
    BehaviorSubject,
    Subject,
    catchError,
    distinctUntilChanged,
    filter,
    fromEvent,
    map,
    mergeMap,
    of,
    skipWhile,
    switchMap,
    take,
    tap,
} from 'rxjs';
import MediaItem from 'types/MediaItem';
import MediaType from 'types/MediaType';
import MediaService from 'types/MediaService';
import PlaylistItem from 'types/PlaylistItem';
import Player from 'types/Player';
import {Logger, canProxy, getProxyUrl, isInternetRadioStation} from 'utils';
import {MAX_DURATION} from 'services/constants';
import observeInternetRadioTrack from 'services/internetRadio/observeInternetRadioTrack';
import {getServiceFromSrc, waitForLogin} from 'services/mediaServices';

export default class HTML5Player implements Player<MediaItem> {
    protected readonly logger: Logger;
    protected readonly element = document.createElement(this.type);
    protected readonly paused$ = new BehaviorSubject(true);
    protected readonly playing$ = new Subject<void>();
    protected readonly item$ = new BehaviorSubject<MediaItem | null>(null);
    protected readonly duration$ = new BehaviorSubject(0);
    protected readonly currentTime$ = new Subject<number>();
    protected readonly error$ = new Subject<unknown>();
    protected readonly nowPlaying$ = new Subject<PlaylistItem | undefined>();
    protected hasWaited = false;
    protected loadedSrc = '';
    protected stopped = false;
    autoplay = false;
    loop = false;
    #muted = true;
    #volume = 1;

    constructor(
        protected readonly mediaType: MediaType,
        name: string,
        index?: 1 | 2
    ) {
        const type = this.type;
        name = index ? `${name}-${index}` : name;
        this.logger = new Logger(`HTML5Player/${type}/${name}`);

        const element = this.element;
        element.className = `html5-${type}-${name} html5-${type}`;
        element.hidden = true;
        element.muted = mediaType === MediaType.Video;
        element.volume = 1;
        element.autoplay = false;
        element.crossOrigin = 'anonymous';

        // Load new items.
        this.observePaused()
            .pipe(
                filter((paused) => !paused || index === 2),
                take(1),
                switchMap(() => this.observeItem()),
                switchMap((item) => {
                    if (item && !this.isLoaded(item)) {
                        return of(undefined).pipe(
                            mergeMap(() => this.createPlayer()),
                            mergeMap(() => this.loadAndPlay(item)),
                            catchError((error) => {
                                this.loadedSrc = '';
                                this.error$.next(error);
                                return EMPTY;
                            }),
                            take(1)
                        );
                    } else {
                        return EMPTY;
                    }
                })
            )
            .subscribe(this.logger);

        // Maintain `duration$`.
        this.observeItem()
            .pipe(
                distinctUntilChanged((a, b) => a?.src === b?.src),
                tap((item) => this.duration$.next(item?.duration || 0)),
                switchMap(() => fromEvent(this.element, 'durationchange')),
                filter(() => !this.stopped),
                map(() => this.duration),
                tap((duration) => this.duration$.next(duration))
            )
            .subscribe(this.logger);

        // Maintain `currentTime$`.
        this.observeItem()
            .pipe(
                distinctUntilChanged((a, b) => a?.src === b?.src),
                tap((item) => this.currentTime$.next(item?.startTime || 0)),
                switchMap(() => fromEvent(this.element, 'timeupdate')),
                map(() => this.currentTime),
                tap((currentTime) => this.currentTime$.next(currentTime))
            )
            .subscribe(this.logger);

        // Loop playback.
        // Using `element.loop` means we don't get an `ended` event.
        fromEvent(this.element, 'ended')
            .pipe(
                filter(() => this.loop),
                tap(() => this.safePlay())
            )
            .subscribe(this.logger);

        fromEvent(element, 'error')
            .pipe(map(() => element.error))
            .subscribe(this.error$);

        // Stop and emit an error on logout.
        this.observeService()
            .pipe(
                switchMap((service) => (service ? service.observeIsLoggedIn() : EMPTY)),
                skipWhile((isLoggedIn) => !isLoggedIn),
                filter((isLoggedIn) => !isLoggedIn),
                tap(() => this.error$.next(Error('Not logged in'))),
                tap(() => this.stop())
            )
            .subscribe(this.logger);

        // Now playing.
        this.observePaused()
            .pipe(
                filter((paused) => !paused),
                take(1),
                tap(() => this.watchNowPlaying())
            )
            .subscribe(this.logger);

        // Log errors.
        this.error$.subscribe(this.logger.error);
    }

    get currentTime(): number {
        const currentTime = this.element.currentTime;
        return this.stopped
            ? 0
            : isFinite(currentTime)
              ? currentTime >= MAX_DURATION
                  ? MAX_DURATION - Math.random() // Keep emitting.
                  : currentTime
              : 0;
    }

    get duration(): number {
        const duration = this.element.duration;
        return this.isInfiniteStream
            ? MAX_DURATION
            : isNaN(duration)
              ? this.item?.duration || 0
              : duration;
    }

    get hidden(): boolean {
        return !!this.element.hidden;
    }

    set hidden(hidden: boolean) {
        this.element.hidden = hidden;
    }

    get item(): MediaItem | null {
        return this.item$.value;
    }

    get muted(): boolean {
        return this.#muted;
    }

    set muted(muted: boolean) {
        this.#muted = muted;
        if (this.mediaType === MediaType.Video) {
            // Audio volume is handled by a `GainNode`.
            this.element.muted = muted;
        }
    }

    get src(): string | undefined {
        return this.item?.src;
    }

    get volume(): number {
        return this.#volume;
    }

    set volume(volume: number) {
        this.#volume = volume;
        if (this.mediaType === MediaType.Video) {
            // Audio volume is handled by a `GainNode`.
            this.element.volume = volume;
        }
    }

    observeCurrentTime(): Observable<number> {
        return this.currentTime$;
    }

    observeDuration(): Observable<number> {
        return this.duration$;
    }

    observeEnded(): Observable<void> {
        return fromEvent(this.element, 'ended').pipe(
            tap(() => {
                if (this.isInfiniteStream) {
                    this.logger.warn('Ended event for infinite stream.');
                }
            }),
            filter(() => !this.isInfiniteStream),
            map(() => undefined)
        );
    }

    observeError(): Observable<unknown> {
        return this.error$;
    }

    observeNowPlaying(station: PlaylistItem): Observable<PlaylistItem> {
        return this.nowPlaying$.pipe(
            filter(() => this.src === station.src),
            map((nowPlaying) => nowPlaying || station)
        );
    }

    observePlaying(): Observable<void> {
        return this.playing$;
    }

    appendTo(parentElement: HTMLElement): void {
        parentElement.appendChild(this.element);
    }

    canPlay(item: MediaItem): boolean {
        return item.mediaType === this.mediaType;
    }

    load(item: MediaItem): void {
        this.logger.log('load', item.src, item.startTime || 0);
        if (this.autoplay) {
            this.stopped = false;
        }
        this.item$.next(item);
        this.paused$.next(!this.autoplay);
        if (this.isLoaded(item)) {
            this.safeReload(item);
        }
    }

    play(): void {
        this.logger.log('play');
        this.stopped = false;
        this.paused$.next(false);
        if (this.item && this.isLoaded(this.item)) {
            this.safePlay();
        }
    }

    pause(): void {
        this.logger.log('pause');
        this.paused$.next(true);
        this.safePause();
    }

    stop(): void {
        this.logger.log('stop');
        this.stopped = true;
        this.paused$.next(true);
        if (this.item?.startTime) {
            this.item$.next({...this.item, startTime: 0});
        }
        this.safeStop();
    }

    seek(time: number): void {
        if (!this.isInfiniteStream) {
            this.element.currentTime = time;
        }
    }

    resize(width: number, height: number): void {
        if (this.mediaType === MediaType.Video) {
            this.element.style.width = `${width}px`;
            this.element.style.height = `${height}px`;
        }
    }

    protected get isInfiniteStream(): boolean {
        return (
            this.element.duration === Infinity ||
            this.item?.duration === MAX_DURATION ||
            this.item?.isLivePlayback ||
            false
        );
    }

    protected get type(): 'video' | 'audio' {
        return this.mediaType === MediaType.Video ? 'video' : 'audio';
    }

    protected get paused(): boolean {
        return this.paused$.value;
    }

    protected observeItem(): Observable<MediaItem | null> {
        return this.item$.pipe(distinctUntilChanged());
    }

    protected observePaused(): Observable<boolean> {
        return this.paused$.pipe(distinctUntilChanged());
    }

    protected observeService(): Observable<MediaService | undefined> {
        return this.observeItem().pipe(
            map((item) => (item ? getServiceFromSrc(item) : undefined)),
            distinctUntilChanged()
        );
    }

    protected async createPlayer(): Promise<void> {
        // No special player for basic `HTML5Player`.
        if (!this.hasWaited) {
            await this.waitForFirstLogin();
        }
    }

    protected getMediaSrc(item: MediaItem): string {
        if (item.blob && !item.blobUrl) {
            (item as any).blobUrl = URL.createObjectURL(item.blob);
        }
        if (item.blobUrl) {
            return item.blobUrl;
        } else if (/^https?:/.test(item.src) && item.proxy && canProxy()) {
            return getProxyUrl('stream', item.src);
        }
        const service = getServiceFromSrc(item);
        // This should throw if you're not logged in.
        const src = service?.getPlayableUrl?.(item) ?? item.src;
        if (!src) {
            throw Error('No media source');
        }
        return src;
    }

    protected isLoaded(item: MediaItem): boolean {
        try {
            const mediaSrc = this.getMediaSrc(item);
            return mediaSrc === this.loadedSrc;
        } catch {
            return false;
        }
    }

    protected async loadAndPlay(item: MediaItem): Promise<void> {
        const mediaSrc = this.getMediaSrc(item);
        const currentSrc = this.element.getAttribute('src');
        if (currentSrc !== mediaSrc) {
            if (currentSrc?.startsWith('blob:')) {
                URL.revokeObjectURL(currentSrc);
            }
            this.element.setAttribute('src', mediaSrc);
        }
        this.loadedSrc = mediaSrc;
        if (!this.paused && this.element.paused) {
            this.element.currentTime = item.startTime || 0;
            try {
                await this.element.play();
                this.playing$.next();
            } catch (err) {
                if (!this.paused) {
                    throw err;
                }
            }
        }
    }

    protected safePause(): void {
        this.element.pause();
    }

    protected async safePlay(): Promise<void> {
        try {
            const service = this.item ? getServiceFromSrc(this.item) : undefined;
            if (service && !service.isLoggedIn()) {
                throw new Error('Not logged in');
            }
            if (this.element.paused) {
                await this.element.play();
            } else {
                // Emitting `playing` needs to be async.
                await Promise.resolve();
            }
            this.playing$.next();
        } catch (err) {
            if (!this.paused) {
                this.error$.next(err);
            }
        }
    }

    protected async safeReload(item: MediaItem): Promise<void> {
        this.element.currentTime = item.startTime || 0;
        if (this.autoplay) {
            await this.safePlay();
        }
    }

    protected safeStop(): void {
        try {
            this.element.pause();
            this.element.load();
        } catch (err) {
            this.logger.warn(err);
        }
    }

    protected async waitForFirstLogin(): Promise<void> {
        if (!this.hasWaited && this.item) {
            const [serviceId] = this.item.src.split(':');
            await waitForLogin(serviceId, 3000);
            this.hasWaited = true;
        }
    }

    protected watchNowPlaying(): void {
        this.observeItem()
            .pipe(
                switchMap((item) =>
                    item && isInternetRadioStation(item)
                        ? this.observePaused().pipe(
                              switchMap((paused) =>
                                  paused ? of(undefined) : observeInternetRadioTrack(item)
                              )
                          )
                        : of(undefined)
                )
            )
            .subscribe(this.nowPlaying$);
    }
}
