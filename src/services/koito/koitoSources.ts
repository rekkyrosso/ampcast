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
    mediaItemsLayout,
    recentlyPlayedTracksLayout,
} from 'components/MediaList/layouts';
import KoitoPager from './KoitoPager';
import KoitoScrobblesBrowser from './components/KoitoScrobblesBrowser';

const serviceId: MediaServiceId = 'koito';

export const koitoScrobbles: MediaSource<MediaItem> = {
    id: `${serviceId}/scrobbles`,
    title: 'Plays',
    icon: 'clock',
    itemType: ItemType.Media,
    Component: KoitoScrobblesBrowser,
    primaryItems: {
        layout: createLayout(recentlyPlayedTracksLayout),
    },

    search() {
        // This doesn't get called (intercepted by `KoitoScrobblesBrowser`).
        return new SimplePager();
    },
};

const koitoSources: readonly AnyMediaSource[] = [
    createTopMultiSource<MediaItem>(ItemType.Media, 'Top Tracks', 'tracks'),
    createTopMultiSource<MediaAlbum>(ItemType.Album, 'Top Albums', 'albums'),
    createTopMultiSource<MediaArtist>(ItemType.Artist, 'Top Artists', 'artists'),
];

export default koitoSources;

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
            createTopSource<T>(type, 'week', {
                title: 'Week',
                ...sourceProps,
            }),
            createTopSource<T>(type, 'month', {
                title: 'Month',
                ...sourceProps,
            }),
            createTopSource<T>(type, 'year', {
                title: 'Year',
                ...sourceProps,
            }),
            createTopSource<T>(type, 'all_time', {
                title: 'All time',
                ...sourceProps,
            }),
        ],
    } as unknown as MediaMultiSource<T>;
}

function createTopSource<T extends MediaObject>(
    type: 'tracks' | 'albums' | 'artists',
    period: 'week' | 'month' | 'year' | 'all_time',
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
                      ? {...createChartLayout(albumsLayout)}
                      : {...createChartLayout(artistsLayout), view: 'card minimal', views: []},
        },
        secondaryItems:
            type === 'tracks'
                ? undefined
                : ({layout: {view: 'none'}} as MediaSource<T>['secondaryItems']),

        search() {
            return new KoitoPager(`top/${type}`, {period}, {maxSize: 1000});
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
        view: 'card small',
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
