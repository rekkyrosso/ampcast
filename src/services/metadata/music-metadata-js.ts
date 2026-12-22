import {nanoid} from 'nanoid';
import {
    type IAudioMetadata,
    type ICommonMetadata,
    type ILyricsTag,
    type IPicture,
} from 'music-metadata';
import ItemType from 'types/ItemType';
import Lyrics from 'types/Lyrics';
import MediaItem from 'types/MediaItem';
import MediaType from 'types/MediaType';
import PlaybackType from 'types/PlaybackType';
import Thumbnail from 'types/Thumbnail';
import {Logger, loadLibrary} from 'utils';
import {getTitleFromUrl} from './metadata';

const logger = new Logger('music-metadata-js');

const noIAudioMetadata: IAudioMetadata = {
    common: {} as any,
    format: {} as any,
    native: {},
    nativeTyped: {},
    quality: {} as any,
};

export async function createMediaItemFromFile(file: File): Promise<MediaItem> {
    await loadLibrary('music-metadata');
    const {parseBlob, selectCover} = await import(
        /* webpackMode: "weak" */
        'music-metadata'
    );
    let metadata = noIAudioMetadata;
    try {
        metadata = await parseBlob(file, {
            duration: true,
            skipCovers: false,
        });
    } catch (err) {
        logger.error(err);
    }
    const {format, common} = metadata;
    const isVideo = file.type.startsWith('video');
    const duration = format.duration || 0;
    const cover = selectCover(common.picture);
    const item = createMediaItem(
        isVideo ? MediaType.Video : MediaType.Audio,
        `blob:${nanoid()}`,
        file.name.replace(/\.\w+$/, ''),
        common
    );
    return {
        ...item,
        duration,
        blob: file,
        thumbnails: getThumbnails(cover),
    };
}

export async function createMediaItemFromStream(
    url: string,
    body: NonNullable<Response['body']>,
    headers: Headers
): Promise<MediaItem> {
    await loadLibrary('music-metadata');
    const {parseWebStream} = await import(
        /* webpackMode: "weak" */
        'music-metadata'
    );
    const contentType = headers.get('content-type');
    let metadata = noIAudioMetadata;
    try {
        const size = headers.get('content-length');
        metadata = await parseWebStream(
            body,
            {
                mimeType: contentType ?? undefined,
                size: size ? parseInt(size, 10) : undefined,
            },
            {
                duration: false,
                skipCovers: true,
                skipPostHeaders: true,
            }
        );
        if (!body.locked) {
            // TODO: See if this is needed.
            // Prevent error in Firefox.
            await body.cancel();
        }
    } catch (err) {
        logger.error(err);
    }
    const {format, common} = metadata;
    const isVideo = contentType?.startsWith('video/');
    const duration = format.duration || 0;
    const item = createMediaItem(
        isVideo ? MediaType.Video : MediaType.Audio,
        url,
        getTitleFromUrl(url),
        common
    );
    return {
        ...item,
        duration: Number(duration.toFixed(3)),
        playbackType: PlaybackType.Direct,
    };
}

function createMediaItem(
    mediaType: MediaType,
    src: string,
    name: string, // file name/url
    data: ICommonMetadata
): MediaItem {
    return {
        src,
        itemType: ItemType.Media,
        mediaType,
        playbackType: PlaybackType.Direct,
        title: data.title || name,
        artists: data.artists || (data.artist ? [data.artist] : undefined),
        album: data.album,
        albumArtists: data.albumArtists,
        genres: data.genres,
        track: data.trackNumber,
        disc: data.discNumber,
        year: data.year,
        isrc: data.isrcs?.[0],
        recording_mbid: data.mbRecordingId,
        artist_mbids: data.mbArtistId,
        release_mbid: data.mbReleaseId,
        albumGain: data.replayGainAlbumGain?.dB,
        albumPeak: data.replayGainAlbumPeak?.dB,
        trackGain: data.replayGainTrackGain?.dB,
        trackPeak: data.replayGainTrackPeak?.dB,
        lyrics: getLyrics(data.lyrics),
        duration: 0,
        playedAt: 0,
    };
}

function getLyrics(lyrics: readonly ILyricsTag[] | undefined): Lyrics | undefined {
    if (lyrics) {
        const syncedLyrics = lyrics?.find((lyrics) => lyrics.syncText?.length);
        if (syncedLyrics) {
            const plain = syncedLyrics.text?.split('\n') || [];
            const synced = syncedLyrics.syncText.map((lyric, index, synced) => {
                return {
                    text: lyric.text,
                    startTime: lyric.timestamp! / 1000,
                    endTime: (synced.at(index + 1)?.timestamp || 0) / 1000,
                };
            });
            return {plain, synced};
        } else {
            const plain = lyrics?.find((lyrics) => lyrics.text)?.text?.split('\n');
            return plain ? {plain} : undefined;
        }
    }
}

function getThumbnails(picture: IPicture | null): readonly Thumbnail[] | undefined {
    if (picture) {
        try {
            const data = Uint8Array.from(picture.data);
            const type = picture.format;
            const blob = new Blob([data], {type});
            return [{blob, width: 200, height: 200, url: ''}];
        } catch (err) {
            logger.error(err);
        }
    }
}
