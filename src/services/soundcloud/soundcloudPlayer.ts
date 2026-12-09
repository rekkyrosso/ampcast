import type {Observable} from 'rxjs';
import {
    EMPTY,
    BehaviorSubject,
    Subject,
    catchError,
    distinctUntilChanged,
    filter,
    firstValueFrom,
    map,
    mergeMap,
    of,
    race,
    switchMap,
    take,
    timer,
} from 'rxjs';
import MediaItem from 'types/MediaItem';
import PlaybackType from 'types/PlaybackType';
import Player from 'types/Player';
import {loadScript, Logger} from 'utils';
import {getService} from 'services/mediaServices';

const logger = new Logger('soundcloudPlayer');

type SoundCloudIFramePlayer = any; // TODO

export class SoundCloudPlayer implements Player<MediaItem> {
    private player: SoundCloudIFramePlayer | null = null;
    private readonly element = document.createElement('iframe');
    private readonly item$ = new BehaviorSubject<MediaItem | null>(null);
    private readonly paused$ = new BehaviorSubject(true);
    private readonly playing$ = new Subject<void>();
    private readonly currentTime$ = new Subject<number>();
    private readonly duration$ = new BehaviorSubject(0);
    private readonly ended$ = new Subject<void>();
    private readonly error$ = new Subject<unknown>();
    private readonly playerLoaded$ = new BehaviorSubject(false);
    private loadedSrc = '';
    private stopped = false;
    private hasWaited = false;
    autoplay = false;
    loop = false;
    #muted = true;
    #volume = 1;

    constructor() {
        this.element.className = 'soundcloud-player';
        this.element.allow = 'encrypted-media *; autoplay *;';
        this.element.hidden = true;

        // Load new media.
        this.observePaused()
            .pipe(
                switchMap((paused) => (paused ? EMPTY : this.observeItem())),
                switchMap((item) => {
                    if (item && item.src !== this.loadedSrc) {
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
            .subscribe(logger);

        this.observeItem()
            .pipe(distinctUntilChanged((a, b) => a?.src === b?.src))
            .subscribe((item) => {
                this.duration$.next(item?.duration || 0);
                this.currentTime$.next(item?.startTime || 0);
            });

        this.observeError().subscribe(logger.error);
    }

    get hidden(): boolean {
        return !!this.element.hidden;
    }

    set hidden(hidden: boolean) {
        this.element.hidden = hidden;
    }

    get muted(): boolean {
        return this.#muted;
    }

    set muted(muted: boolean) {
        this.#muted = muted;
        this.synchVolume();
    }

    get volume(): number {
        return this.#volume;
    }

    set volume(volume: number) {
        this.#volume = volume;
        this.synchVolume();
    }

    observeCurrentTime(): Observable<number> {
        return this.currentTime$.pipe(distinctUntilChanged());
    }

    observeDuration(): Observable<number> {
        return this.duration$.pipe(distinctUntilChanged());
    }

    observeEnded(): Observable<void> {
        return this.ended$;
    }

    observeError(): Observable<unknown> {
        return this.error$;
    }

    observePlaying(): Observable<void> {
        return this.playing$;
    }

    appendTo(parentElement: HTMLElement): void {
        parentElement.appendChild(this.element);
    }

    canPlay(item: MediaItem): boolean {
        const soundcloud = getService('soundcloud');
        return (
            item.src.startsWith('soundcloud:') &&
            (item.playbackType === PlaybackType.IFrame || !soundcloud?.isLoggedIn())
        );
    }

    load(item: MediaItem): void {
        logger.log('load', item.src, item.startTime || 0);
        if (this.autoplay) {
            this.stopped = false;
        }
        this.item$.next(item);
        this.paused$.next(!this.autoplay);
        if (item.src === this.loadedSrc) {
            this.player?.seekTo((item.startTime || 0) * 1000);
            if (this.autoplay) {
                this.player?.play();
            }
        }
    }

    play(): void {
        logger.log('play');
        this.stopped = false;
        this.paused$.next(false);
        if (this.src === this.loadedSrc) {
            this.player?.play();
        }
    }

    pause(): void {
        logger.log('pause');
        this.paused$.next(true);
        this.player?.pause();
    }

    stop(): void {
        logger.log('stop');
        this.stopped = true;
        this.paused$.next(true);
        this.player?.pause();
        this.player?.seekTo(0);
        this.currentTime$.next(0);
        this.loadedSrc = ''; // Re-load (seems to always work)
        if (this.item?.startTime) {
            this.item$.next({...this.item, startTime: 0});
        }
    }

    seek(time: number): void {
        this.player?.seekTo(time * 1000);
    }

    resize(): void {
        // Not needed.
    }

    private get Widget(): any {
        return window.SC?.Widget;
    }

    private get item(): MediaItem | null {
        return this.item$.value;
    }

    private get paused(): boolean {
        return this.paused$.value;
    }

    private get showContent(): boolean {
        return !!getService('soundcloud')?.iframeAudioPlayback?.showContent;
    }

    private get src(): string | undefined {
        return this.item?.src;
    }

    private get url(): string | undefined {
        const item = this.item;
        if (item) {
            const [, type, id] = item.src.split(':');
            return type === 'url' ? item.externalUrl : `https://api.soundcloud.com/tracks/${id}`;
        }
    }

    private observeItem(): Observable<MediaItem | null> {
        return this.item$.pipe(distinctUntilChanged());
    }

    private observePaused(): Observable<boolean> {
        return this.paused$.pipe(distinctUntilChanged());
    }

    private async createPlayer(): Promise<void> {
        if (this.player) {
            return;
        }
        this.element.style.visibility = this.showContent ? 'inherit' : 'hidden';
        await this.loadPlayer();
        const loaded = await this.waitForPlayer();
        if (!loaded) {
            throw Error('SoundCloud player not loaded');
        }
    }

    private async loadPlayer(): Promise<void> {
        if (this.Widget) {
            return;
        }
        const Widget = await this.loadScript();

        const {READY, PLAY, PLAY_PROGRESS, FINISH, ERROR} = Widget.Events;
        const player = Widget(this.element);

        player.bind(READY, () => {
            player.bind(ERROR, (err: unknown) => {
                this.error$.next(err);
            });
            player.bind(PLAY, () => {
                this.playing$.next();
            });
            player.bind(PLAY_PROGRESS, ({currentPosition}: {currentPosition: number}) => {
                if (!this.stopped) {
                    this.currentTime$.next(currentPosition / 1000);
                }
            });
            player.bind(FINISH, () => {
                this.ended$.next();
                if (this.loop) {
                    player.seekTo(0);
                    player.play();
                }
            });

            this.synchVolume();

            this.player = player;
            this.playerLoaded$.next(true);
        });
    }

    private async loadScript(): Promise<any> {
        if (this.Widget) {
            return this.Widget;
        }
        if (!this.url) {
            throw Error('No media source');
        }
        const host = 'https://w.soundcloud.com/player';
        this.element.src = `${host}/?url=${encodeURIComponent(this.url)}`;
        await loadScript(`${host}/api.js`);
        return this.Widget;
    }

    private async loadAndPlay(item: MediaItem): Promise<void> {
        if (this.paused) {
            return;
        }

        if (!this.url) {
            throw Error('No media source');
        }

        const startTime = item.startTime;

        this.player.load(this.url, {
            auto_play: true,
            visual: this.showContent,
            single_active: false,
            buying: false,
            sharing: false,
            liking: false,
            download: false,
            show_artwork: this.showContent,
            show_comments: false,
            show_playcount: false,
            callback: () => {
                this.loadedSrc = item.src;
                this.synchVolume();
                this.player.getCurrentSound((sound: SoundCloud.Sound) => {
                    if (sound.playable) {
                        this.duration$.next(sound.duration / 1000);
                    } else {
                        this.error$.next(Error('Not playable'));
                    }
                });
                if (startTime) {
                    this.player.seekTo(startTime * 1000);
                }
            },
        });
    }

    private synchVolume(): void {
        this.player?.setVolume(this.muted ? 0 : this.volume * 100);
    }

    private async waitForPlayer(): Promise<boolean> {
        const playerLoaded$ = this.playerLoaded$;
        let loaded = playerLoaded$.value;
        if (!loaded && !this.hasWaited) {
            const loaded$ = playerLoaded$.pipe(filter((loaded) => loaded));
            const timeout$ = timer(6000).pipe(map(() => false));
            loaded = await firstValueFrom(race(loaded$, timeout$));
            this.hasWaited = true;
        }
        return loaded;
    }
}

export default new SoundCloudPlayer();
