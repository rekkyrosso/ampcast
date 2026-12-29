import ItemType from 'types/ItemType';
import MediaAlbum from 'types/MediaAlbum';
import MediaArtist from 'types/MediaArtist';
import MediaItem from 'types/MediaItem';
import MediaObject from 'types/MediaObject';
import MediaServiceId from 'types/MediaServiceId';
import MediaType from 'types/MediaType';
import Thumbnail from 'types/Thumbnail';
import SimplePager from 'services/pagers/SimplePager';
import koitoSettings from './koitoSettings';

const serviceId: MediaServiceId = 'koito';

export function createMediaObjects<T extends MediaObject>(
    items: readonly Koito.MediaObject[]
): readonly T[] {
    return items.map((item) => createMediaObject(item));
}

export function createMediaObject<T extends MediaObject>(item: Koito.MediaObject): T {
    if ('aliases' in item) {
        return createMediaArtist(item) as T;
    } else if ('is_various_artists' in item) {
        return createMediaAlbum(item) as T;
    } else if ('album_id' in item) {
        return createMediaItemFromTrack(item) as T;
    } else if (isListen(item)) {
        return createMediaItemFromListen(item) as T;
    } else if (isNowPlaying(item)) {
        return {
            ...createMediaItemFromTrack(item.track),
            src: `${serviceId}:listen:now-playing`,
            playedAt: -1,
        } as T;
    } else if (isChartEntry(item)) {
        return {
            ...createMediaObject(item.item),
            position: item.rank,
        } as T;
    } else {
        throw Error('Not supported');
    }
}

export function createMediaAlbum(album: Koito.Album): MediaAlbum {
    return {
        itemType: ItemType.Album,
        src: `${serviceId}:album:${album.id}`,
        title: album.title,
        artists: album.artists?.map((artist) => artist.name),
        pager: new SimplePager(),
        playCount: album.listen_count,
        thumbnails: getThumbnails(album.image),
    };
}

export function createMediaArtist(artist: Koito.Artist): MediaArtist {
    return {
        itemType: ItemType.Artist,
        src: `${serviceId}:artist:${artist.id}`,
        title: artist.name,
        pager: new SimplePager(),
        playCount: artist.listen_count,
        thumbnails: getThumbnails(artist.image),
        artist_mbid: artist.musicbrainz_id || undefined,
    };
}

export function createMediaItemFromListen(listen: Koito.Listen): MediaItem {
    const track = listen.track;
    const playedAt = Math.floor(Date.parse(listen.time) / 1000);

    return {
        itemType: ItemType.Media,
        mediaType: MediaType.Audio,
        src: `${serviceId}:listen:${playedAt}`,
        title: track.title,
        artists: track.artists?.map((artist) => artist.name),
        duration: 0,
        thumbnails: getThumbnails(track.image),
        playedAt,
    };
}

export function createMediaItemFromTrack(track: Koito.Track): MediaItem {
    return {
        itemType: ItemType.Media,
        mediaType: MediaType.Audio,
        src: `${serviceId}:track:${track.id}`,
        title: track.title,
        artists: track.artists?.map((artist) => artist.name),
        duration: track.duration || 0,
        playCount: track.listen_count,
        thumbnails: getThumbnails(track.image),
        recording_mbid: track.musicbrainz_id || undefined,
        playedAt: 0,
    };
}

function getThumbnails(image: Koito.Image): readonly Thumbnail[] | undefined {
    if (image.xl.startsWith('/image/00000000')) {
        return undefined;
    } else {
        const toUrl = (image: string) => `${koitoSettings.host}${image}`;
        return [
            {url: toUrl(image.medium), width: 300, height: 300},
            {url: toUrl(image.large), width: 640, height: 640},
            {url: toUrl(image.xl), width: 1000, height: 1000},
        ];
    }
}

function isChartEntry(item: Koito.MediaObject): item is Koito.ChartEntry {
    return 'rank' in item;
}

function isListen(item: Koito.MediaObject): item is Koito.Listen {
    return 'time' in item;
}

function isNowPlaying(item: Koito.MediaObject): item is Koito.NowPlaying {
    return 'currently_playing' in item;
}
