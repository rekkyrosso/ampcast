import React, {useCallback} from 'react';
import MediaItem from 'types/MediaItem';
import MediaService from 'types/MediaService';
import MediaSource from 'types/MediaSource';
import {canUpdateNowPlaying} from 'services/scrobble/scrobbleSettings';
import ScrobblesBrowser from 'components/MediaBrowser/ScrobblesBrowser';
import useScrobblesPager from 'components/MediaBrowser/useScrobblesPager';
import LastFmHistoryPager from '../LastFmHistoryPager';

export interface LastFmScrobblesBrowserProps {
    service: MediaService;
    source: MediaSource<MediaItem>;
}

export default function LastFmScrobblesBrowser({
    service: lastfm,
    source: scrobbles,
}: LastFmScrobblesBrowserProps) {
    const createHistoryPager = useCallback((from?: number) => {
        return new LastFmHistoryPager('listens', {from});
    }, []);
    const createNowPlayingPager = useCallback(() => {
        if (canUpdateNowPlaying('lastfm')) {
            return new LastFmHistoryPager('now-playing');
        }
    }, []);

    const {pager, total} = useScrobblesPager(createHistoryPager, createNowPlayingPager);

    return (
        <ScrobblesBrowser
            service={lastfm}
            source={scrobbles}
            title={total == null ? undefined : `${total.toLocaleString()} scrobbles`}
            pager={pager}
        />
    );
}
