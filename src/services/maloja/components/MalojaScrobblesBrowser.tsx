import React, {useCallback} from 'react';
import MediaItem from 'types/MediaItem';
import MediaService from 'types/MediaService';
import MediaSource from 'types/MediaSource';
import ScrobblesBrowser from 'components/MediaBrowser/ScrobblesBrowser';
import useScrobblesPager from 'components/MediaBrowser/useScrobblesPager';
import MalojaHistoryPager from '../MalojaHistoryPager';

export interface MalojaScrobblesBrowserProps {
    service: MediaService;
    source: MediaSource<MediaItem>;
}

export default function MalojaScrobblesBrowser({
    service: maloja,
    source: scrobbles,
}: MalojaScrobblesBrowserProps) {
    const createHistoryPager = useCallback((from?: number, to?: number) => {
        return new MalojaHistoryPager(from ? {from} : {to: to!});
    }, []);

    const {pager, total} = useScrobblesPager(createHistoryPager, undefined, 20_000);

    return (
        <ScrobblesBrowser
            service={maloja}
            source={scrobbles}
            title={total ? `${total.toLocaleString()} scrobbles` : undefined}
            pager={pager}
        />
    );
}
