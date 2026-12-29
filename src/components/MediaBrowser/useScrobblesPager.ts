import {useEffect, useMemo, useState} from 'react';
import {
    Subscription,
    concatMap,
    debounceTime,
    interval,
    map,
    merge,
    of,
    skipWhile,
    switchMap,
    take,
    tap,
} from 'rxjs';
import MediaItem from 'types/MediaItem';
import Pager from 'types/Pager';
import {Logger, partition, uniqBy} from 'utils';
import {observePlaybackStart, observePlaybackEnd} from 'services/mediaPlayback/playback';
import SubjectPager from 'services/pagers/SubjectPager';
import WrappedPager from 'services/pagers/WrappedPager';
import fetchFirstPage from 'services/pagers/fetchFirstPage';

const logger = new Logger('useScrobblesPager');

export default function useScrobblesPager(
    createHistoryPager: (from?: number) => Pager<MediaItem>,
    createNowPlayingPager?: () => Pager<MediaItem> | undefined
) {
    const startAt = useMemo(() => Math.floor(Date.now() / 1000), []);
    const [pager, setPager] = useState<Pager<MediaItem> | null>(null);
    const [total, setTotal] = useState<number | undefined>(undefined);

    useEffect(() => {
        const recentItemsPager = new SubjectPager<MediaItem>();
        const historyPager = createHistoryPager();
        const pager = new WrappedPager<MediaItem>(recentItemsPager, historyPager);
        const playbackEvents$ = merge(observePlaybackStart(), observePlaybackEnd()).pipe(
            debounceTime(10_000)
        );
        const everyMinute$ = interval(55_000); // Allow for debounce time.
        const refresh$ = merge(
            ...[playbackEvents$, everyMinute$].concat(createNowPlayingPager ? [of(0)] : [])
        );
        const subscription = new Subscription();

        let lastPlayedAt = 0;

        const fetchRecentlyPlayed = async () => {
            try {
                if (lastPlayedAt) {
                    let nowPlaying: MediaItem | undefined;
                    let items: readonly MediaItem[] = [];
                    const historyPager = createHistoryPager(lastPlayedAt + 1);
                    const nowPlayingPager = createNowPlayingPager?.();
                    if (nowPlayingPager) {
                        [[nowPlaying], items] = await Promise.all([
                            fetchFirstPage(nowPlayingPager),
                            fetchFirstPage(historyPager),
                        ]);
                    } else {
                        items = await fetchFirstPage(historyPager);
                    }
                    lastPlayedAt = items[0]?.playedAt || lastPlayedAt + 1;
                    // Try to retain previous items. They may have additional metadata and thumbnails.
                    const prevItems = await fetchFirstPage(recentItemsPager, {keepAlive: true});
                    const [[prevNowPlaying], prevRecentItems] = partition(prevItems, (item) =>
                        item.src.endsWith(':now-playing')
                    );
                    const recentItems = uniqBy(
                        'playedAt',
                        items
                            .map(
                                (item) =>
                                    prevRecentItems.find(
                                        (prevItem) => prevItem.playedAt === item.playedAt
                                    ) || item
                            )
                            .concat(prevRecentItems)
                    );
                    nowPlaying =
                        nowPlaying?.title === prevNowPlaying?.title &&
                        String(nowPlaying?.artists) === String(prevNowPlaying?.artists)
                            ? prevNowPlaying
                            : nowPlaying;
                    recentItemsPager.next(nowPlaying ? [nowPlaying, ...recentItems] : recentItems);
                }
            } catch (err) {
                logger.error(err);
            }
        };

        subscription.add(
            historyPager
                .observeItems()
                .pipe(
                    skipWhile((items) => items.length === 0),
                    take(1),
                    map((items) => items[0].playedAt),
                    tap((playedAt) => (lastPlayedAt = playedAt)),
                    switchMap(() =>
                        refresh$.pipe(
                            debounceTime(5_000),
                            concatMap(() => fetchRecentlyPlayed())
                        )
                    )
                )
                .subscribe(logger)
        );

        subscription.add(pager.observeSize().subscribe(setTotal));
        subscription.add(() => pager.disconnect());

        recentItemsPager.next([]);
        setPager(pager);

        return () => subscription.unsubscribe();
    }, [startAt, createHistoryPager, createNowPlayingPager]);

    return {pager, total};
}
