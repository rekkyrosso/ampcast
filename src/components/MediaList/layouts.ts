import ItemType from 'types/ItemType';
import MediaListLayout, {Field} from 'types/MediaListLayout';

export const defaultMediaItemCard: MediaListLayout['card'] = {
    h1: 'Title',
    h2: 'Artist',
    h3: 'AlbumAndYear',
    data: 'Duration',
};

export const allMediaItemFields: readonly Field[] = [
    'Title',
    'Artist',
    'Album',
    'AlbumArtist',
    'Track',
    'Disc',
    'Duration',
    'Year',
    'Genre',
    'GlobalPlayCount',
    'GlobalLikes',
    'GlobalRating',
    'PlayCount',
    'LastPlayed',
    'Rating',
    'AddedAt',
    'BitRate',
    'Bpm',
    'Container',
];

export const defaultMediaItemFields: readonly Field[] = ['Title', 'Artist', 'Album', 'Duration'];

export const allAlbumFields: readonly Field[] = [
    'Title',
    'Artist',
    'Year',
    'TrackCount',
    'AlbumType',
    'Genre',
    'Description',
    'MultiDisc',
    'Copyright',
    'AddedAt',
];

export const mediaItemsLayout: MediaListLayout = {
    view: 'card',
    card: defaultMediaItemCard,
    details: [...defaultMediaItemFields, 'Year', 'Genre'],
    extraFields: allMediaItemFields,
};

export const playlistItemsLayout: MediaListLayout = {...mediaItemsLayout, view: 'details'};

export const recentlyPlayedTracksLayout: MediaListLayout = {
    view: 'card',
    card: {...defaultMediaItemCard, data: 'LastPlayed'},
    details: [...defaultMediaItemFields, 'LastPlayed'],
    extraFields: allMediaItemFields,
};

export const listensLayout: MediaListLayout = {
    view: 'card',
    card: {
        h1: 'Title',
        h2: 'Artist',
        h3: 'AlbumAndYear',
        data: 'ListenDate',
    },
    details: ['ListenDate', 'Title', 'Artist', 'Album', 'Duration', 'Genre'],
};

export const mostPlayedTracksLayout: MediaListLayout = {
    view: 'card',
    card: {...defaultMediaItemCard, data: 'PlayCount'},
    details: ['Index', ...defaultMediaItemFields, 'PlayCount'],
    extraFields: allMediaItemFields,
};

export const topTracksLayout: MediaListLayout = {
    view: 'card',
    card: {...defaultMediaItemCard, data: 'Rating'},
    details: [...defaultMediaItemFields, 'Rating'],
    extraFields: allMediaItemFields,
};

export const albumTracksLayout: MediaListLayout = {
    view: 'details',
    card: {...defaultMediaItemCard, index: 'Track'},
    details: ['Track', 'Title', 'Duration', 'Artist'],
    extraFields: allMediaItemFields,
};

export const otherTracksLayout: MediaListLayout = {
    view: 'details',
    card: defaultMediaItemCard,
    details: ['Index', 'Title', 'Duration', 'Album', 'Track', 'Year'],
    extraFields: allMediaItemFields,
};

export const radiosLayout: MediaListLayout = {
    view: 'card small',
    card: {h1: 'Name'},
    details: ['Name'],
    extraFields: [],
};

export const songChartsLayout: MediaListLayout = {
    view: 'card small',
    card: {
        index: 'Position',
        h1: 'Title',
        h2: 'Artist',
        h3: 'AlbumAndYear',
        data: 'Duration',
    },
    details: ['Position', ...defaultMediaItemFields, 'Year', 'Genre'],
    extraFields: allMediaItemFields,
};

export const videosLayout: MediaListLayout = {
    view: 'card compact',
    card: {
        h1: 'Title',
        h2: 'Artist',
        h3: 'AlbumAndYear',
        data: 'Duration',
    },
    details: ['Title', 'Artist', 'Album', 'Year', 'Duration'],
    extraFields: allMediaItemFields,
};

export const folderItemsLayout: MediaListLayout = {
    view: 'card minimal',
    views: [],
    card: {
        thumb: 'FileIcon',
        h1: 'FileName',
    },
    details: ['FileName'],
    extraFields: ['FileName'],
};

export const albumsLayout: MediaListLayout = {
    view: 'card compact',
    card: {
        h1: 'Title',
        h2: 'Artist',
        h3: 'Year',
    },
    details: ['Title', 'Artist', 'Year', 'TrackCount'],
    extraFields: allAlbumFields,
};

export const recentlyAddedAlbumsLayout: MediaListLayout = {
    ...albumsLayout,
    card: {
        ...albumsLayout.card,
        data: 'AddedAt',
    },
    details: albumsLayout.details.concat('AddedAt'),
};

export const artistsLayout: MediaListLayout = {
    view: 'card compact',
    card: {
        h1: 'Name',
        h2: 'Genre',
    },
    details: ['Name', 'Genre'],
    extraFields: ['Description', 'AddedAt', 'Followers'],
};

export const playlistsLayout: MediaListLayout = {
    view: 'card compact',
    card: {
        h1: 'Name',
        h2: 'Owner',
        h3: 'Progress',
        data: 'TrackCount',
    },
    details: ['Name', 'Owner', 'TrackCount', 'Progress'],
    extraFields: ['Description', 'AddedAt', 'ModifiedAt', 'Genre', 'GlobalLikes'],
};

export function getDefaultLayout(itemType: ItemType): MediaListLayout {
    switch (itemType) {
        case ItemType.Album:
            return albumsLayout;

        case ItemType.Artist:
            return artistsLayout;

        case ItemType.Folder:
            return folderItemsLayout;

        case ItemType.Media:
            return mediaItemsLayout;

        case ItemType.Playlist:
            return playlistsLayout;
    }
}
