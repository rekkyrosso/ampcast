import {EMPTY, debounceTime, filter, map, mergeMap, switchMap, takeUntil, timer} from 'rxjs';
import Listen from 'types/Listen';
import MediaItem from 'types/MediaItem';
import Scrobbler from 'types/Scrobbler';
import {Logger, exists, partition} from 'utils';
import {canScrobbleTrack, canUpdateNowPlaying} from 'services/scrobbleSettings';
import fetchFirstPage from 'services/pagers/fetchFirstPage';
import {findScrobble, observeUnscrobbled, updateListens} from 'services/localdb/listens';
import {observePlaybackEnd, observePlaybackStart} from 'services/mediaPlayback/playback';
import session from 'services/session';

const logger = new Logger('registerScrobbler');

const scrobblers: Scrobbler[] = [];

export default function registerScrobbler(scrobbler: Scrobbler): void {
    scrobblers.push(scrobbler);

    scrobbler
        .observeIsLoggedIn()
        .pipe(
            switchMap((isLoggedIn) => (isLoggedIn ? observeUnscrobbled(scrobbler.id) : EMPTY)),
            debounceTime(10_000),
            mergeMap((listens) => scrobble(scrobbler, listens))
        )
        .subscribe(logger);
}

observePlaybackStart()
    .pipe(
        map(({currentItem}) => currentItem),
        filter(exists),
        switchMap((item) =>
            timer(10_000).pipe(
                map(() => item),
                takeUntil(observePlaybackEnd())
            )
        ),
        mergeMap((item) =>
            Promise.all(
                scrobblers.map((scrobbler) => {
                    return updateNowPlaying(scrobbler, item);
                })
            )
        )
    )
    .subscribe(logger);

async function scrobble(scrobbler: Scrobbler, listens: readonly Listen[]): Promise<void> {
    try {
        if (!scrobbler.isLoggedIn()) {
            return;
        }

        const timeFuzziness = 30;
        const maxScrobbles = 50;

        // Only scrobble listens that originated in this window.
        // Or old unscrobbled items.
        const oneHourAgo = Math.floor(Date.now() / 1000) - 3600;
        listens = listens.filter(
            (listen) =>
                canScrobbleTrack(scrobbler.id, listen) &&
                (listen.sessionId === session.id || oneHourAgo > listen.playedAt)
        );
        if (listens.length === 0) {
            return;
        }
        let history: readonly MediaItem[] = [];
        if (scrobbler.createHistoryPager) {
            const latestTimestamp = Math.max(
                ...listens.map((item) => item.endedAt || item.playedAt + item.duration)
            );
            const earliestTimestamp = Math.min(...listens.map((item) => item.playedAt));
            const from = earliestTimestamp - timeFuzziness;
            const to = latestTimestamp + timeFuzziness;
            const pager = scrobbler.createHistoryPager(from, to);
            if (pager) {
                history = await fetchFirstPage(pager);
            }
        }
        const scrobbledAt = Math.floor(Date.now() / 1000);
        const [unscrobbled, scrobbled] = partition(
            listens,
            (listen) => !findScrobble(history, listen)
        );
        if (scrobbled.length > 0) {
            await updateListens(
                scrobbled.map((item) => ({
                    playedAt: item.playedAt,
                    [`${scrobbler.id}ScrobbledAt`]: item.endedAt || scrobbledAt,
                }))
            );
        }
        if (unscrobbled.length > 0) {
            unscrobbled.reverse();
            unscrobbled.length = Math.min(unscrobbled.length, maxScrobbles);
            await scrobbler.scrobble(unscrobbled);
            await updateListens(
                unscrobbled.map((item) => ({
                    playedAt: item.playedAt,
                    [`${scrobbler.id}ScrobbledAt`]: scrobbledAt,
                }))
            );
        }
    } catch (err) {
        logger.info(`${scrobbler.name}.scrobble()`);
        logger.error(err);
    }
}

async function updateNowPlaying(scrobbler: Scrobbler, item: MediaItem): Promise<void> {
    try {
        if (
            scrobbler.updateNowPlaying &&
            scrobbler.isLoggedIn() &&
            canUpdateNowPlaying(scrobbler.id) &&
            canScrobbleTrack(scrobbler.id, item)
        ) {
            scrobbler.updateNowPlaying(item);
        }
    } catch (err) {
        logger.info(`${scrobbler.name}.updateNowPlaying()`);
        logger.error(err);
    }
}
