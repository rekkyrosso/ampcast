import {EMPTY, debounceTime, filter, map, mergeMap, switchMap, takeUntil, timer} from 'rxjs';
import Listen from 'types/Listen';
import {observeUnscrobbled} from 'services/localdb/listens';
import {observePlaybackEnd, observePlaybackStart} from 'services/mediaPlayback/playback';
import {canScrobbleTrack, observeCanUpdateNowPlaying} from 'services/scrobbleSettings';
import {exists, Logger} from 'utils';
import malojaApi from './malojaApi';
import {observeIsLoggedIn} from './malojaAuth';

const logger = new Logger('malojaScrobbler');

export function scrobble(): void {
    observeIsLoggedIn()
        .pipe(
            switchMap((isLoggedIn) => (isLoggedIn ? observeCanUpdateNowPlaying('maloja') : EMPTY)),
            switchMap((canUpdateNowPlaying) =>
                canUpdateNowPlaying ? observePlaybackStart() : EMPTY
            ),
            map(({currentItem}) => currentItem),
            filter(exists),
            filter((item) => canScrobbleTrack('maloja', item)),
            switchMap((item) =>
                timer(10_000).pipe(
                    map(() => item),
                    takeUntil(observePlaybackEnd())
                )
            ),
            mergeMap((item) => malojaApi.updateNowPlaying(item))
        )
        .subscribe(logger);

    observeIsLoggedIn()
        .pipe(
            switchMap((isLoggedIn) => (isLoggedIn ? observeUnscrobbled('maloja') : EMPTY)),
            debounceTime(10_000),
            mergeMap((items) => scrobble(items))
        )
        .subscribe(logger);

    async function scrobble(listens: readonly Listen[]): Promise<void> {
        try {
            logger.log('scrobble', {listens});
        } catch (err) {
            logger.error(err);
        }
    }
}

export default {scrobble};
