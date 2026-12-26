import {Except} from 'type-fest';
import ItemType from 'types/ItemType';
import MediaAlbum from 'types/MediaAlbum';
import MediaArtist from 'types/MediaArtist';
import MediaItem from 'types/MediaItem';
import MediaListLayout, {Field} from 'types/MediaListLayout';
import MediaObject from 'types/MediaObject';
import MediaServiceId from 'types/MediaServiceId';
import MediaSource, {AnyMediaSource, MediaMultiSource} from 'types/MediaSource';
import SimplePager from 'services/pagers/SimplePager';
import {
    albumsLayout,
    artistsLayout,
    getDefaultLayout,
    listensLayout,
    mediaItemsLayout,
    recentlyPlayedTracksLayout,
} from 'components/MediaList/layouts';
import MalojaHistoryBrowser from './components/MalojaHistoryBrowser';
import MalojaScrobblesBrowser from './components/MalojaScrobblesBrowser';
import MalojaHistoryPager from './MalojaHistoryPager';
import MalojaPager from './MalojaPager';

const serviceId: MediaServiceId = 'maloja';

export const malojaScrobbles: MediaSource<MediaItem> = {
    id: `${serviceId}/scrobbles`,
    title: 'Scrobbles',
    icon: 'clock',
    itemType: ItemType.Media,
    Component: MalojaScrobblesBrowser,
    primaryItems: {
        layout: createLayout(recentlyPlayedTracksLayout),
    },

    search() {
        // This doesn't get called (intercepted by `MalojaScrobblesBrowser`).
        return new SimplePager();
    },
};

const malojaHistory: MediaSource<MediaItem> = {
    id: `${serviceId}/history`,
    title: 'History',
    icon: 'clock',
    itemType: ItemType.Media,
    Component: MalojaHistoryBrowser,
    primaryItems: {
        layout: createLayout(listensLayout),
    },

    search({startAt: to}: {startAt?: number} = {}) {
        return new MalojaHistoryPager({to: to || Math.floor(Date.now() / 1000)});
    },
};

const malojaSources: readonly AnyMediaSource[] = [
    createTopMultiSource<MediaItem>(ItemType.Media, 'Top Tracks', 'tracks'),
    createTopMultiSource<MediaAlbum>(ItemType.Album, 'Top Albums', 'albums'),
    createTopMultiSource<MediaArtist>(ItemType.Artist, 'Top Artists', 'artists'),
    malojaHistory,
];

export default malojaSources;

function createTopMultiSource<T extends MediaObject>(
    itemType: T['itemType'],
    title: string,
    type: 'tracks' | 'albums' | 'artists'
): MediaMultiSource<T> {
    const icon = 'star';
    const layout = getDefaultLayout(itemType);
    const sourceProps: Except<MediaSource<T>, 'id' | 'search' | 'title'> = {
        icon,
        itemType,
        primaryItems: {layout},
    };
    return {
        id: `${serviceId}/top/${type}`,
        title,
        icon,
        searchable: false,
        sources: [
            createTopSource<T>(type, 'thisweek', {
                title: 'Week',
                ...sourceProps,
            }),
            createTopSource<T>(type, 'thismonth', {
                title: 'Month',
                ...sourceProps,
            }),
            createTopSource<T>(type, 'thisyear', {
                title: 'Year',
                ...sourceProps,
            }),
            createTopSource<T>(type, 'alltime', {
                title: 'All time',
                ...sourceProps,
            }),
        ],
    } as unknown as MediaMultiSource<T>; // ಠ_ಠ
}

function createTopSource<T extends MediaObject>(
    type: 'tracks' | 'albums' | 'artists',
    period: 'thisweek' | 'thismonth' | 'thisyear' | 'alltime',
    props: Except<MediaSource<T>, 'id' | 'search'>
): MediaSource<T> {
    const sourceId = `${serviceId}/top/${type}`;
    return {
        ...props,
        sourceId,
        id: `${sourceId}/${period}`,
        primaryItems: {
            layout:
                type === 'tracks'
                    ? createChartLayout(mediaItemsLayout)
                    : type === 'albums'
                      ? {...createChartLayout(albumsLayout), view: 'card small'}
                      : {...createChartLayout(artistsLayout), view: 'card minimal', views: []},
        },
        secondaryItems:
            type === 'tracks'
                ? undefined
                : ({layout: {view: 'none'}} as MediaSource<T>['secondaryItems']),

        search() {
            return new MalojaPager(`charts/${type}`, {in: period}, {maxSize: 1000});
        },
    };
}

function createLayout(layout: MediaListLayout): MediaListLayout {
    const excludedFields: Field[] = ['Year', 'Genre', 'TrackCount'];
    return {
        ...layout,
        // Remove default fields with no data.
        details: layout.details.filter((field) => !excludedFields.includes(field)),
    };
}

function createChartLayout(layout: MediaListLayout): MediaListLayout {
    layout = createLayout(layout);
    return {
        ...layout,
        view: 'card compact',
        card: {
            ...layout.card,
            index: 'Position',
            data: 'PlayCount',
        },
        details: [
            'Position',
            ...layout.details.filter((field) => field !== 'Index' && field !== 'PlayCount'),
            'PlayCount',
        ],
    };
}
