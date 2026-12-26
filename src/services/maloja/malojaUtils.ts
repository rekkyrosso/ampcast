import {nanoid} from 'nanoid';
import ItemType from 'types/ItemType';
import MediaAlbum from 'types/MediaAlbum';
import MediaArtist from 'types/MediaArtist';
import MediaItem from 'types/MediaItem';
import MediaObject from 'types/MediaObject';
import MediaServiceId from 'types/MediaServiceId';
import MediaType from 'types/MediaType';
import Thumbnail from 'types/Thumbnail';
import SimplePager from 'services/pagers/SimplePager';
import malojaApi from './malojaApi';

const serviceId: MediaServiceId = 'maloja';

export function createMediaObjects<T extends MediaObject>(
    items: readonly Maloja.MediaObject[]
): readonly T[] {
    return items.map((item) => createMediaObject(item));
}

export function createMediaObject<T extends MediaObject>(item: Maloja.MediaObject): T {
    if (typeof item === 'string' || 'artist_id' in item) {
        return createMediaArtist(item) as T;
    } else if ('albumtitle' in item || 'album_id' in item) {
        return createMediaAlbum(item) as T;
    } else if ('track' in item || 'track_id' in item) {
        return createMediaItem(item) as T;
    } else {
        return createMediaItem(item) as T;
    }
}

export function createMediaArtist(artist: Maloja.Artist | Maloja.ArtistChartEntry): MediaArtist {
    let id: string | number = nanoid();
    let position: number | undefined;
    let playCount: number | undefined;
    let thumbnails: Thumbnail[] | undefined;

    if (typeof artist === 'object') {
        id = artist.artist_id;
        position = artist.rank;
        playCount = artist.scrobbles;
        thumbnails = malojaApi.getThumbnails(`artist_id=${id}`);
        artist = artist.artist;
    }

    return {
        itemType: ItemType.Artist,
        src: `${serviceId}:artist:${id}`,
        title: artist,
        pager: new SimplePager(),
        position,
        playCount,
        thumbnails,
    };
}

export function createMediaAlbum(album: Maloja.Album | Maloja.AlbumChartEntry): MediaAlbum {
    let id: string | number = nanoid();
    let position: number | undefined;
    let playCount: number | undefined;
    let thumbnails: Thumbnail[] | undefined;

    if ('rank' in album) {
        id = album.album_id;
        position = album.rank;
        playCount = album.scrobbles;
        thumbnails = malojaApi.getThumbnails(`album_id=${id}`);
        album = album.album;
    }

    return {
        itemType: ItemType.Album,
        src: `${serviceId}:album:${id}`,
        title: album.albumtitle,
        artists: album.artists,
        pager: new SimplePager(),
        position,
        playCount,
        thumbnails,
    };
}

export function createMediaItem(
    track: Maloja.Track | Maloja.TrackChartEntry | Maloja.Scrobble
): MediaItem {
    let id: string | number = nanoid();
    let playedAt = 0;
    let position: number | undefined;
    let playCount: number | undefined;
    let thumbnails: Thumbnail[] | undefined;

    if ('rank' in track) {
        id = track.track_id;
        position = track.rank;
        playCount = track.scrobbles;
        thumbnails = malojaApi.getThumbnails(`track_id=${id}`);
        track = track.track;
    } else if ('time' in track) {
        id = track.time;
        playedAt = track.time;
        track = track.track;
    }

    return {
        itemType: ItemType.Media,
        mediaType: MediaType.Audio,
        src: `${serviceId}:${playedAt ? 'scrobble' : 'track'}:${id}`,
        title: track.title,
        artists: track.artists,
        album: track.album?.albumtitle,
        albumArtists: track.album?.artists,
        duration: track.length || 0,
        position,
        playedAt,
        playCount,
        thumbnails,
    };
}
