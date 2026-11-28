import type {Observable} from 'rxjs';
import {distinctUntilChanged, mergeMap, of, tap, timer} from 'rxjs';
import MediaItem from 'types/MediaItem';
import PlaylistItem from 'types/PlaylistItem';
import {isInternetRadioStation} from 'utils';
import {fetchNowPlaying} from './onlineRadioBox';

export default function observeInternetRadioTrack(
    station: MediaItem
): Observable<PlaylistItem | undefined> {
    let previousTrack: PlaylistItem | undefined;
    return isInternetRadioStation(station)
        ? timer(500, 12_000).pipe(
              mergeMap(() => fetchNowPlaying(station, previousTrack)),
              distinctUntilChanged((a, b) => a?.src === b?.src),
              tap((track) => (previousTrack = track))
          )
        : of(undefined);
}
