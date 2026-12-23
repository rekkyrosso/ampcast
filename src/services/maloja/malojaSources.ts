import ItemType from 'types/ItemType';
import MediaItem from 'types/MediaItem';
import MediaServiceId from 'types/MediaServiceId';
import MediaSource, {AnyMediaSource} from 'types/MediaSource';
import Pager from 'types/Pager';
import SimplePager from 'services/pagers/SimplePager';

const serviceId: MediaServiceId = 'maloja';

export const malojaScrobbles: MediaSource<MediaItem> = {
    id: `${serviceId}/scrobbles`,
    title: 'Scrobbles',
    icon: 'clock',
    itemType: ItemType.Media,
    // Component: LastFmScrobblesBrowser,

    search(): Pager<MediaItem> {
        // This doesn't get called (intercepted by `LastFmScrobblesBrowser`).
        return new SimplePager();
    },
};

const malojaSources: readonly AnyMediaSource[] = [];

export default malojaSources;

// function addPlayCount(layout: MediaListLayout): MediaListLayout {
//     return {
//         ...layout,
//         card: {...layout.card, data: 'PlayCount'},
//         details: uniq([...layout.details, 'PlayCount']),
//     };
// }
