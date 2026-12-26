import React from 'react';
import MediaItem from 'types/MediaItem';
import MediaService from 'types/MediaService';
import MediaSource from 'types/MediaSource';
import HistoryBrowser from 'components/MediaBrowser/HistoryBrowser';
import useHistoryStart from './useHistoryStart';

export interface MalojaHistoryBrowserProps {
    service: MediaService;
    source: MediaSource<MediaItem>;
}

export default function MalojaHistoryBrowser({
    service: maloja,
    source: history,
}: MalojaHistoryBrowserProps) {
    const minDate = useHistoryStart();

    return <HistoryBrowser service={maloja} source={history} minDate={minDate} />;
}
