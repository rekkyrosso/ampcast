import ItemType from 'types/ItemType';
import MediaItem from 'types/MediaItem';
import MediaServiceId from 'types/MediaServiceId';
import MediaSource from 'types/MediaSource';
import Pager from 'types/Pager';
import SonosphereHistoryPager from './SonosphereHistoryPager';

const serviceId: MediaServiceId = 'sonosphere';

export const sonosphereScrobbles: MediaSource<MediaItem> = {
    id: `${serviceId}/scrobbles`,
    title: 'Scrobbles',
    icon: 'clock',
    itemType: ItemType.Media,

    search(): Pager<MediaItem> {
        return new SonosphereHistoryPager();
    },
};

export default sonosphereScrobbles;
