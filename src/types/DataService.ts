import type React from 'react';
import BaseMediaService from './BaseMediaService';
import Listen from './Listen';
import MediaItem from './MediaItem';
import Pager from './Pager';
import ServiceType from './ServiceType';

export default interface DataService extends BaseMediaService {
    readonly serviceType: ServiceType.DataService;
    // Everything below here should be optional.
    readonly host?: string;
    createHistoryPager?: (from?: number, to?: number) => Pager<MediaItem> | undefined;
    scrobble?: (listens: readonly Listen[]) => Promise<void>;
    updateNowPlaying?: (item: MediaItem) => Promise<void>;
    readonly Components?: BaseMediaService['Components'] & {
        ManagePlaylists?: React.FC<{service: DataService}>; // Local DB
        ServerSettings?: React.FC<{service: DataService}>; // Maloja/Koito
    };
}
