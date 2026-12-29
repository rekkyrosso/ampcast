import React, {useCallback} from 'react';
import MediaItem from 'types/MediaItem';
import MediaService from 'types/MediaService';
import MediaSource from 'types/MediaSource';
import {canUpdateNowPlaying} from 'services/scrobble/scrobbleSettings';
import SimpleMediaPager from 'services/pagers/SimpleMediaPager';
import ScrobblesBrowser from 'components/MediaBrowser/ScrobblesBrowser';
import useScrobblesPager from 'components/MediaBrowser/useScrobblesPager';
import koitoApi from '../koitoApi';
import KoitoHistoryPager from '../KoitoHistoryPager';
import {createMediaObject} from '../koitoUtils';

export interface KoitoScrobblesBrowserProps {
    service: MediaService;
    source: MediaSource<MediaItem>;
}

export default function KoitoScrobblesBrowser({
    service: koito,
    source: scrobbles,
}: KoitoScrobblesBrowserProps) {
    const createHistoryPager = useCallback((from?: number) => {
        return new KoitoHistoryPager({from});
    }, []);
    const createNowPlayingPager = useCallback(() => {
        if (canUpdateNowPlaying('koito')) {
            return new SimpleMediaPager(async () => {
                const nowPlaying = await koitoApi.getNowPlaying();
                if (nowPlaying) {
                    const item = createMediaObject<MediaItem>(nowPlaying);
                    return [item];
                } else {
                    return [];
                }
            });
        }
    }, []);

    const {pager, total} = useScrobblesPager(createHistoryPager, createNowPlayingPager);

    return (
        <ScrobblesBrowser
            service={koito}
            source={scrobbles}
            title={total ? `${total.toLocaleString()} plays` : undefined}
            pager={pager}
        />
    );
}
