import React, {useCallback} from 'react';
import MediaItem from 'types/MediaItem';
import MediaService from 'types/MediaService';
import MediaSource from 'types/MediaSource';
import {canUpdateNowPlaying} from 'services/scrobble/scrobbleSettings';
import ScrobblesBrowser from 'components/MediaBrowser/ScrobblesBrowser';
import useScrobblesPager from 'components/MediaBrowser/useScrobblesPager';
import ListenBrainzHistoryPager from '../ListenBrainzHistoryPager';

export interface ListenBrainzScrobblesBrowserProps {
    service: MediaService;
    source: MediaSource<MediaItem>;
}

export default function ListenBrainzScrobblesBrowser({
    service: listenbrainz,
    source: scrobbles,
}: ListenBrainzScrobblesBrowserProps) {
    const createHistoryPager = useCallback((min_ts?: number) => {
        return new ListenBrainzHistoryPager('listens', {min_ts}, true);
    }, []);
    const createNowPlayingPager = useCallback(() => {
        if (canUpdateNowPlaying('listenbrainz')) {
            return new ListenBrainzHistoryPager('playing-now');
        }
    }, []);

    const {pager, total} = useScrobblesPager(createHistoryPager, createNowPlayingPager);

    return (
        <ScrobblesBrowser
            service={listenbrainz}
            source={scrobbles}
            title={total == null ? undefined : `${total.toLocaleString()} listens`}
            pager={pager}
        />
    );
}
