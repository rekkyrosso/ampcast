import type {Observable} from 'rxjs';
import {
    EMPTY,
    Subject,
    debounce,
    distinctUntilChanged,
    filter,
    fromEvent,
    skip,
    switchMap,
    takeUntil,
    tap,
    throttleTime,
    timer,
} from 'rxjs';
import PlaybackReporter from 'types/PlaybackReporter';
import PlaybackState, {LoadedPlaybackState} from 'types/PlaybackState';
import {Logger} from 'utils';
import playback, {
    observePlaybackEnd,
    observePlaybackStart,
    observePlaybackState,
} from 'services/mediaPlayback/playback';

const logger = new Logger('registerPlaybackReporter');

const reporters: PlaybackReporter[] = [];

export default function registerPlaybackReporter(reporter: PlaybackReporter): void {
    reporters.push(reporter);
}

const stopped$ = new Subject<void>();

fromEvent(window, 'pagehide').subscribe(() => {
    stopped$.next();
    const state = playback.getPlaybackState();
    if (isLoadedPlaybackState(state)) {
        getReporter(state)?.onStop?.(state);
    }
});

observePlaybackState()
    .pipe(
        distinctUntilChanged((a, b) => a.currentItem?.id === b.currentItem?.id),
        filter(isLoadedPlaybackState),
        tap((state) => getReporter(state)?.onLoad?.(state.currentItem))
    )
    .subscribe(logger);

observePlaybackStart()
    .pipe(
        filter(isLoadedPlaybackState),
        debounce((state) => timer(getReporter(state)?.playbackStartDelay ?? 2_000)),
        tap((state) => getReporter(state)?.onStart?.(state))
    )
    .subscribe(logger);

observePlaybackEnd()
    .pipe(
        tap(() => stopped$.next()),
        filter(isLoadedPlaybackState),
        tap((state) => getReporter(state)?.onStop?.(state))
    )
    .subscribe(logger);

observePlaybackProgress()
    .pipe(
        filter(isLoadedPlaybackState),
        tap((state) => getReporter(state)?.onProgress?.(state))
    )
    .subscribe(logger);

observePlaybackStart()
    .pipe(
        switchMap(() =>
            filter(isLoadedPlaybackState)
                ? observePlaybackState().pipe(
                      filter(isLoadedPlaybackState),
                      distinctUntilChanged((a, b) => a.paused === b.paused),
                      skip(1),
                      takeUntil(stopped$)
                  )
                : EMPTY
        ),
        tap((state) => {
            const reporter = getReporter(state);
            if (state.paused) {
                reporter?.onPause?.(state);
            } else {
                reporter?.onResume?.(state);
            }
        })
    )
    .subscribe(logger);

function getReporter(state: LoadedPlaybackState): PlaybackReporter | undefined {
    return reporters.find((reporter) => reporter.match(state.currentItem));
}

function isLoadedPlaybackState(state: PlaybackState): state is LoadedPlaybackState {
    return state.currentItem !== null;
}

function observePlaybackProgress(): Observable<PlaybackState> {
    return observePlaybackStart().pipe(
        filter(isLoadedPlaybackState),
        switchMap((state) => {
            const reporter = getReporter(state);

            return reporter?.onProgress
                ? observePlaybackState().pipe(
                      throttleTime(reporter.progressInterval || 10_000, undefined, {
                          leading: false,
                          trailing: true,
                      }),
                      takeUntil(stopped$)
                  )
                : EMPTY;
        })
    );
}
