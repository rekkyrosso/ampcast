import ItemType from 'types/ItemType';
import MediaAlbum from 'types/MediaAlbum';
import MediaArtist from 'types/MediaArtist';
import MediaItem from 'types/MediaItem';
import MediaObject from 'types/MediaObject';
import Thumbnail from 'types/Thumbnail';
import {Logger} from 'utils';
import {bestOf, findBestMatch} from 'services/metadata';
import {isPersonalMedia, isPublicMedia} from 'services/mediaServices';
import {createMediaAlbum, createMediaArtist, createMediaItem} from './theaudiodbUtils';

const logger = new Logger('theaudiodb');

const host = 'https://www.theaudiodb.com/api/v1/json/123';

const thumbnailsCache = new Map<string, readonly Thumbnail[] | undefined>();

export async function addMetadata<T extends MediaObject>(
    item: T,
    signal?: AbortSignal
): Promise<T> {
    try {
        switch (item.itemType) {
            case ItemType.Album: {
                const album = await getMediaAlbum(item, {signal});
                if (album) {
                    if (isPersonalMedia(item)) {
                        return bestOf(item, album as T);
                    } else if (isPublicMedia(item)) {
                        const {artist_mbids} = album;
                        return bestOf(item, {artist_mbids} as T);
                    }
                }
                break;
            }

            case ItemType.Artist: {
                const artist = await getMediaArtist(item, {signal});
                if (artist) {
                    if (isPersonalMedia(item)) {
                        return bestOf(item, artist as T);
                    } else if (isPublicMedia(item)) {
                        const {artist_mbid} = artist;
                        return bestOf(item, {artist_mbid} as T);
                    }
                }
                break;
            }

            case ItemType.Media: {
                const track = await getMediaItem(item, {signal});
                if (track) {
                    if (isPersonalMedia(item)) {
                        return bestOf(item, track as T);
                    } else if (isPublicMedia(item)) {
                        const {artist_mbids, recording_mbid, isrc} = track;
                        return bestOf(item, {
                            artist_mbids,
                            recording_mbid,
                            isrc,
                        } as T);
                    }
                }
                break;
            }
        }
    } catch (err) {
        logger.error(err);
    }
    return item;
}

async function getMediaAlbum(
    item: MediaAlbum,
    init?: RequestInit
): Promise<MediaAlbum | undefined> {
    const artist = item.artists?.[0];
    if (artist) {
        const albums = await searchAlbum(artist, item.title, init);
        // This should work with an album.
        const album = findBestMatch(albums as any, item as any) as unknown as
            | MediaAlbum
            | undefined;
        thumbnailsCache.set(item.src, album?.thumbnails);
        return album;
    }
}

async function getMediaArtist(
    item: MediaArtist,
    init?: RequestInit
): Promise<MediaArtist | undefined> {
    const [artist] = await searchArtist(item.title, init);
    if (artist.title === item.title) {
        return artist;
    }
}

async function getMediaItem(item: MediaItem, init?: RequestInit): Promise<MediaItem | undefined> {
    const artist = item.artists?.[0];
    if (artist) {
        const tracks = await searchTrack(artist, item.title, init);
        const track = findBestMatch(tracks, item, item.isrc ? [item.isrc] : undefined);
        thumbnailsCache.set(item.src, track?.thumbnails);
        return track;
    }
}

async function getThumbnails(
    item: MediaAlbum | MediaItem,
    signal?: AbortSignal
): Promise<readonly Thumbnail[] | undefined> {
    if (thumbnailsCache.has(item.src)) {
        return thumbnailsCache.get(item.src);
    }
    if (item.itemType === ItemType.Media) {
        const track = await getMediaItem(item, {signal});
        return track?.thumbnails;
    } else {
        const album = await getMediaAlbum(item, {signal});
        return album?.thumbnails;
    }
}

async function lookupAlbum(albumId: string, init?: RequestInit): Promise<MediaAlbum | undefined> {
    try {
        const {album: albums} = await fetchJSON<TheAudioDB.AlbumsResponse>(
            '/album.php',
            {
                m: albumId,
            },
            init
        );
        const album = albums?.[0];
        return album ? createMediaAlbum(album) : undefined;
    } catch (err) {
        logger.error(err);
    }
}

async function searchAlbum(
    artist: string,
    album: string,
    init?: RequestInit
): Promise<readonly MediaAlbum[]> {
    try {
        const {album: albums} = await fetchJSON<TheAudioDB.AlbumsResponse>(
            '/searchalbum.php',
            {
                s: artist,
                a: album,
            },
            init
        );
        return albums?.map((album) => createMediaAlbum(album)) || [];
    } catch (err) {
        logger.error(err);
        return [];
    }
}

async function searchArtist(name: string, init?: RequestInit): Promise<readonly MediaArtist[]> {
    try {
        const {artists} = await fetchJSON<TheAudioDB.ArtistsResponse>(
            '/search.php',
            {s: name},
            init
        );
        return artists?.map((artist) => createMediaArtist(artist)) || [];
    } catch (err) {
        logger.error(err);
        return [];
    }
}

async function searchTrack(
    artist: string,
    track: string,
    init?: RequestInit
): Promise<readonly MediaItem[]> {
    try {
        const {track: tracks} = await fetchJSON<TheAudioDB.TracksResponse>(
            '/searchtrack.php',
            {
                s: artist,
                t: track,
            },
            init
        );
        if (tracks?.[0]) {
            const [track] = tracks;
            let item = createMediaItem(track);
            if (!item.thumbnails && track.idAlbum) {
                const album = await lookupAlbum(track.idAlbum, init);
                item = {
                    ...item,
                    thumbnails: album?.thumbnails,
                    year: album?.year || item.year,
                    albumArtists: album?.artists,
                };
            }
            return [item];
        }
    } catch (err) {
        logger.error(err);
    }
    return [];
}

async function fetchJSON<T>(path: string, params: any = {}, init?: RequestInit): Promise<T> {
    if (path.startsWith('/')) {
        path = path.slice(1);
    }
    path = `${path}?${new URLSearchParams(params)}`;

    const request = new Request(`${host}/${path}`, init);

    const response = await fetch(request);

    if (!response.ok) {
        throw response;
    }

    return response.json();
}

export default {
    addMetadata,
    getMediaAlbum,
    getMediaArtist,
    getMediaItem,
    getThumbnails,
};
