import IcecastReadableStream from 'icecast-metadata-js/src/IcecastReadableStream';
import ItemType from 'types/ItemType';
import LinearType from 'types/LinearType';
import MediaItem from 'types/MediaItem';
import MediaObject from 'types/MediaObject';
import MediaType from 'types/MediaType';
import PlaybackType from 'types/PlaybackType';
import PlaylistItem from 'types/PlaylistItem';
import {Logger, canProxy, getProxyUrl, mediaTypes, toUtf8, uniq} from 'utils';
import {MAX_DURATION} from 'services/constants';
import lastfmApi from 'services/lastfm/lastfmApi';
import listenbrainzApi from 'services/listenbrainz/listenbrainzApi';
import {lookupByService} from 'services/lookup';
import mixcloudApi from 'services/mixcloud/mixcloudApi';
import musicbrainzApi from 'services/musicbrainz/musicbrainzApi';
import {getMediaItemFromSoundCloudUrl} from 'services/soundcloud/soundcloudEmbed';
import theaudiodb from 'services/theaudiodb';
import youtubeApi from 'services/youtube/youtubeApi';
import {createMediaItemFromStream} from './music-metadata-js';
import {findBestMatch} from './matcher';
import {findThumbnails} from './thumbnails';
import {parsePlaylist} from './playlistParser';

const logger = new Logger('metadata');

export interface AddMetadataOptions {
    overWrite?: boolean;
    strictMatch?: boolean;
}

async function addMetadata<T extends MediaItem>(item: T): Promise<T> {
    try {
        const {artists: [artist = ''] = [], title} = item;
        if (artist && title) {
            const transposedItem = {...item, title: artist, artists: [title]};

            // First use MusicBrainz API.
            let foundItem: MediaItem | undefined;
            try {
                const mbItems = await musicbrainzApi.search(artist, title);
                foundItem =
                    musicbrainzApi.findBestMatch(mbItems, item) ||
                    musicbrainzApi.findBestMatch(mbItems, transposedItem);
            } catch (err: any) {
                if (Number(err?.status) < 500) {
                    logger.error(err);
                }
                // ListenBrainz API.
                try {
                    const lbItems = await listenbrainzApi.search(artist, title);
                    foundItem =
                        findBestMatch(lbItems, item) || findBestMatch(lbItems, transposedItem);
                } catch (err: any) {
                    if (Number(err?.status) < 500) {
                        logger.error(err);
                    }
                }
            }
            if (foundItem) {
                const enhancedItem = bestOf(foundItem, item) as T;
                const [audiodbItem, lastfmItem] = await Promise.all([
                    theaudiodb.addMetadata(enhancedItem),
                    lastfmApi.addMetadata(enhancedItem),
                ]);
                return {
                    ...enhancedItem,
                    src: item.src,
                    thumbnails: audiodbItem.thumbnails || lastfmItem.thumbnails,
                    externalUrl: undefined,
                };
            }
            // TheAudioDB.
            const enhancedItem = await theaudiodb.addMetadata(item);
            if (enhancedItem !== item) {
                let thumbnails = enhancedItem.thumbnails;
                if (!thumbnails) {
                    thumbnails = await lastfmApi.getThumbnails(enhancedItem);
                }
                return {...enhancedItem, thumbnails};
            }
            // last.fm search.
            const lastfmItems = await lastfmApi.search(`${artist} ${title}`);
            const lastfmItem =
                findBestMatch(lastfmItems, item) || findBestMatch(lastfmItems, transposedItem);
            if (lastfmItem) {
                const {title, artists, thumbnails} = lastfmItem;
                return {
                    ...item,
                    title,
                    artists,
                    thumbnails,
                };
            } else {
                // last.fm track info.
                const enhancedItem = await lastfmApi.addMetadata<T>(item, {overWrite: true});
                if (enhancedItem !== item) {
                    return enhancedItem;
                }
            }
        }
    } catch (err) {
        logger.error(err);
    }
    return item;
}

export async function addMetadataToRadioTrack(
    item: PlaylistItem,
    station: MediaItem
): Promise<PlaylistItem> {
    if (item.linearType === undefined) {
        const enhancedItem = await addMetadata(item);
        if (enhancedItem === item || !enhancedItem.thumbnails) {
            const foundItem = await lookupByService(enhancedItem, [
                'spotify',
                'apple',
                'soundcloud',
            ]);
            if (foundItem && foundItem.mediaType !== MediaType.Video) {
                return enhancedItem === item
                    ? {
                          ...item,
                          linearType: LinearType.MusicTrack,
                          title: foundItem.title,
                          artists: foundItem.artists,
                          album: foundItem.album,
                          albumArtists: foundItem.albumArtists,
                          duration: foundItem.duration,
                          genres: foundItem.genres || item.genres,
                          recording_mbid: foundItem.recording_mbid,
                          release_mbid: foundItem.release_mbid,
                          artist_mbids: foundItem.artist_mbids,
                          thumbnails: foundItem.thumbnails || station.thumbnails,
                      }
                    : {
                          ...enhancedItem,
                          linearType: LinearType.MusicTrack,
                          album: item.album || foundItem.album,
                          albumArtists: item.albumArtists || foundItem.albumArtists,
                          duration: item.duration || foundItem.duration,
                          genres: item.genres || foundItem.genres,
                          thumbnails: foundItem.thumbnails || station.thumbnails,
                      };
            }
        }
        let thumbnails = enhancedItem.thumbnails;
        if (!thumbnails && enhancedItem !== item) {
            thumbnails = await findThumbnails(enhancedItem, false);
        }
        if (!thumbnails) {
            thumbnails = station.thumbnails;
        }
        return {
            ...enhancedItem,
            linearType: enhancedItem === item ? LinearType.Unknown : LinearType.MusicTrack,
            thumbnails,
        };
    } else {
        return item;
    }
}

export function bestOf<T extends MediaObject>(a: T, b: Partial<T> = {}): T {
    const keys = uniq(Object.keys(a).concat(Object.keys(b))) as (keyof T)[];
    const result: any = keys.reduce<T>((result: T, key: keyof T) => {
        if (a[key] !== undefined) {
            result[key] = a[key];
        } else if (b[key] !== undefined) {
            result[key] = b[key]!;
        }
        return result;
    }, {} as T);
    if (a.itemType === ItemType.Media) {
        result.duration = a.duration || (b as any).duration || 0;
        // Don't set album details if albums don't match.
        if (a.album !== (b as any).album) {
            if (a.album) {
                result.albumArtists = a.albumArtists;
                result.track = a.track;
            } else {
                result.albumArtists = (b as any).albumArtists;
                result.track = (b as any).track;
            }
        }
    }
    return result;
}

export function createLookupFromTitle(text = ''): MediaItem | null {
    const [artist, title] = splitTitle(text);
    return createLookupItem(artist, title);
}

function createLookupItem(artist = '', title = ''): MediaItem | null {
    if (artist && title) {
        return {
            title,
            artists: [artist],
            src: '',
            itemType: ItemType.Media,
            mediaType: MediaType.Audio,
            duration: 0,
            playedAt: 0,
        };
    } else {
        return null;
    }
}

export async function createMediaItemFromTitle(text = ''): Promise<MediaItem | null> {
    const [artist, title] = splitTitle(text);
    return createMediaItemFromArtistAndTitle(artist, title);
}

export async function createMediaItemFromArtistAndTitle(
    artist = '',
    title = ''
): Promise<MediaItem | null> {
    const lookupItem = createLookupItem(artist, title);
    if (lookupItem) {
        const foundItem = await addMetadata(lookupItem);
        if (foundItem === lookupItem) {
            return null;
        } else {
            return foundItem;
        }
    } else {
        return null;
    }
}

function splitTitle(title: string): [string, string] | [] {
    // From web-scrobbler.
    // https://github.com/web-scrobbler/web-scrobbler/blob/master/src/core/content/util.ts
    const ytTitleRegExps = [
        // Artist "Track", Artist: "Track", Artist - "Track", etc.
        {
            pattern: /(.+?)([\s:—-])+\s*"(.+?)"/,
            groups: {artist: 1, track: 3},
        },
        // Artist「Track」 (Japanese tracks)
        {
            pattern: /(.+?)[『｢「](.+?)[」｣』]/,
            groups: {artist: 1, track: 2},
        },
        // Track (... by Artist)
        {
            pattern: /(\w[\s\w]*?)\s+\([^)]*\s*by\s*([^)]+)+\)/,
            groups: {artist: 2, track: 1},
        },
    ];
    const trim = (text: string): string => {
        return text.trim().replace(/^"|"$/g, '').trim();
    };
    for (const regExp of ytTitleRegExps) {
        const match = regExp.pattern.exec(title);
        if (match) {
            const artist = match[regExp.groups.artist];
            const title = match[regExp.groups.track];
            return [trim(artist), trim(title)];
        }
    }
    const separators = '-\u2013\u2014/|:~'
        .split('')
        .map((separator) => [
            ` ${separator + separator} `,
            ` ${separator} `,
            separator + separator,
            separator,
        ])
        .flat();
    for (const separator of separators) {
        if (title.includes(separator)) {
            const [artist, ...rest] = title.split(separator);
            return [trim(artist), trim(rest.join(separator))];
        }
    }
    return [];
}

export async function createMediaItemFromUrl(
    url: string,
    searchForMetadata?: boolean,
    timeout = 3000
): Promise<MediaItem> {
    const {hostname} = new URL(url);
    if (hostname.includes('mixcloud.com')) {
        return mixcloudApi.getMediaItem(url);
    } else if (hostname.includes('soundcloud.com')) {
        return getMediaItemFromSoundCloudUrl(url);
    } else if (/youtu\.?be/.test(hostname)) {
        return youtubeApi.getMediaItem(url);
    } else {
        const getDefaultStreamingItem = (): MediaItem => {
            return createMediaItemByPlaybackType(
                url,
                url.endsWith('.m3u8') ? PlaybackType.HLS : PlaybackType.Direct
            );
        };
        const getStreamingItem = async (url: string): Promise<MediaItem> => {
            let response: Response;
            try {
                response = await fetch(url, {
                    headers: {'Icy-MetaData': '1'},
                    signal: AbortSignal.timeout(timeout),
                });
            } catch (err: any) {
                if (err?.name === 'TimeoutError') {
                    throw err;
                } else {
                    response = await fetch(url, {
                        signal: AbortSignal.timeout(timeout),
                    });
                }
            }

            if (!response.ok) {
                throw response;
            }

            const headers = response.headers;
            const contentType = headers?.get('content-type')?.toLowerCase() || '';

            if (mediaTypes.hls.includes(contentType)) {
                // Only SomaFM supports `PlaybackType.HLSMetadata`.
                return createMediaItemByPlaybackType(url, PlaybackType.HLS);
            } else if (mediaTypes.m3u.includes(contentType)) {
                const text = await response.text();
                return createMediaItemFromPlaylist(url, text);
            }

            const isIcy = await hasIcyMetadata(
                response,
                mediaTypes.ogg.includes(contentType) ? 'ogg' : 'icy'
            );

            if (headers?.get('icy-name') || headers?.get('icy-url')) {
                return createMediaItemFromIcecastHeaders(url, headers, isIcy);
            } else if (mediaTypes.ogg.includes(contentType)) {
                return createMediaItemByPlaybackType(
                    url,
                    isIcy ? PlaybackType.IcecastOgg : PlaybackType.Direct
                );
            } else if (isIcy) {
                return createMediaItemByPlaybackType(url, PlaybackType.Icecast);
            } else if (searchForMetadata && response.body) {
                return createMediaItemFromStream(url, response.body, headers);
            } else {
                return getDefaultStreamingItem();
            }
        };
        try {
            const item = await getStreamingItem(url);
            return item;
        } catch (err: any) {
            logger.error(err);
            if (err?.name !== 'TimeoutError' && canProxy()) {
                try {
                    const proxyUrl = getProxyUrl('stream', url);
                    const item = await getStreamingItem(proxyUrl);
                    return {...item, src: url, proxy: true};
                } catch (err) {
                    logger.error(err);
                }
            }
        }
        return getDefaultStreamingItem();
    }
}

async function hasIcyMetadata(response: Response, type: 'icy' | 'ogg'): Promise<boolean> {
    response = response.clone();
    const start = performance.now();
    let found = false;
    const abortError = new Error();
    abortError.name = 'AbortError';
    const abortAfterTimeout = () => {
        if (performance.now() - start > 500) {
            throw abortError;
        }
    };
    const icecast = new IcecastReadableStream(response, {
        metadataTypes: [type],
        icyDetectionTimeout: 500,
        // enableLogging: true,
        onMetadata: () => {
            found = true;
            throw abortError;
        },
        onStream: abortAfterTimeout,
        onMetadataFailed: abortAfterTimeout,
        onError: abortAfterTimeout,
    });
    await icecast.startReading();
    return found;
}

export function getTitleFromUrl(url: string): string {
    const {hostname, pathname} = new URL(url);
    const [path, ...paths] = pathname.replace(/\/+$/, '').split('/').reverse();
    const readableHost = hostname.replace(/^(www)\./, '');
    const readablePath = path.replace(/\.\w+$/, '');
    return path
        ? paths[0]
            ? `${readableHost}/…/${readablePath}`
            : `${readableHost}/${readablePath}`
        : readableHost;
}

function createMediaItemByPlaybackType(url: string, playbackType: PlaybackType): MediaItem {
    const isStation = [
        PlaybackType.Icecast,
        PlaybackType.IcecastM3u,
        PlaybackType.IcecastOgg,
    ].includes(playbackType);
    return {
        itemType: ItemType.Media,
        mediaType: MediaType.Audio,
        linearType: isStation ? LinearType.Station : undefined,
        playbackType,
        src: url,
        title: getTitleFromUrl(url),
        duration: isStation ? MAX_DURATION : 0,
        playedAt: 0,
    };
}

function createMediaItemFromIcecastHeaders(
    url: string,
    headers: Headers,
    isIcy: boolean
): MediaItem {
    const contentType = headers?.get('content-type')?.toLowerCase() || '';
    const getIcy = (name: string) => {
        const value = headers.get(`icy-${name}`);
        if (value) {
            return toUtf8(value);
        }
    };
    const genre = getIcy('genre');
    const externalUrl = headers.get('icy-url');
    return {
        itemType: ItemType.Media,
        mediaType: MediaType.Audio,
        linearType: LinearType.Station,
        playbackType: isIcy
            ? mediaTypes.ogg.includes(contentType)
                ? PlaybackType.IcecastOgg
                : PlaybackType.Icecast
            : PlaybackType.Direct,
        src: url,
        title: getIcy('name')?.replace(/^(none|stream|no name)$/i, '') || getTitleFromUrl(url),
        externalUrl: externalUrl?.startsWith('http') ? externalUrl : undefined,
        description: getIcy('description'),
        genres: genre ? [genre] : undefined,
        duration: MAX_DURATION,
        playedAt: 0,
        bitRate: Number(headers.get('icy-br')) || undefined,
    };
}

async function createMediaItemFromPlaylist(url: string, playlist: string): Promise<MediaItem> {
    const [itemUrl] = parsePlaylist(playlist);
    if (itemUrl) {
        // Get the first item in the playlist.
        const item = await createMediaItemFromUrl(itemUrl);
        if (item.playbackType === PlaybackType.Icecast) {
            // Use the station information (if it exists).
            return {...item, src: url, playbackType: PlaybackType.IcecastM3u};
        } else {
            // Only Icecast playlists are supported for now.
            throw Error('Playlist type not supported');
        }
    } else {
        throw Error('Empty playlist');
    }
}
