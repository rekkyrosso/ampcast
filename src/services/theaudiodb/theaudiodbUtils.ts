import getYouTubeID from 'get-youtube-id';
import ItemType from 'types/ItemType';
import MediaAlbum from 'types/MediaAlbum';
import MediaArtist from 'types/MediaArtist';
import MediaItem from 'types/MediaItem';
import MediaType from 'types/MediaType';
import Thumbnail from 'types/Thumbnail';
import {getTextFromHtml} from 'utils';
import SimplePager from 'services/pagers/SimplePager';

const serviceId = 'theaudiodb';

export function createMediaArtist(artist: TheAudioDB.Artist): MediaArtist {
    return {
        src: `${serviceId}:artist:${artist.idArtist}`,
        itemType: ItemType.Artist,
        title: artist.strArtist,
        description: getBiography(artist),
        genres: artist.strGenre ? [artist.strGenre] : undefined,
        thumbnails: createThumbnails(artist.strArtistThumb),
        origin: artist.strCountry || undefined,
        artist_mbid: artist.strMusicBrainzID || undefined,
        website: artist.strWebsite || undefined,
        pager: new SimplePager(),
    };
}

export function createMediaAlbum(album: TheAudioDB.Album): MediaAlbum {
    return {
        src: `${serviceId}:album:${album.idAlbum}`,
        itemType: ItemType.Album,
        title: album.strAlbum,
        artists: album.strArtist ? [album.strArtist] : undefined,
        description: getAlbumDescription(album),
        genres: album.strGenre ? [album.strGenre] : undefined,
        year: Number(album.intYearReleased) || undefined,
        thumbnails: createThumbnails(album.strAlbumThumb),
        artist_mbids: album.strMusicBrainzArtistID ? [album.strMusicBrainzArtistID] : undefined,
        // release_group_mbid: album.strMusicBrainzID || undefined,
        pager: new SimplePager(),
    };
}

export function createMediaItem(track: TheAudioDB.Track): MediaItem {
    return {
        src: `${serviceId}:track:${track.idTrack}`,
        itemType: ItemType.Media,
        mediaType: MediaType.Audio,
        title: track.strTrack,
        album: track.strAlbum || undefined,
        artists: track.strArtist ? [track.strArtist] : undefined,
        description: getTrackDescription(track),
        duration: Number(track.intDuration || 0) / 1000,
        track: Number(track.intTrackNumber || 0) || undefined,
        // disc: Number(track.intCD || 0) || undefined,
        genres: track.strGenre ? [track.strGenre] : undefined,
        thumbnails: createThumbnails(track.strTrackThumb),
        isrc: track.strISRC || undefined,
        recording_mbid: track.strMusicBrainzID || undefined,
        // release_group_mbid: track.strMusicBrainzAlbumID || undefined,
        artist_mbids: track.strMusicBrainzArtistID ? [track.strMusicBrainzArtistID] : undefined,
        youtube_id: getYouTubeID(track.strMusicVid || '') || undefined,
        playedAt: 0,
    };
}

function createThumbnails(url: string | null): readonly Thumbnail[] | undefined {
    if (url) {
        return [
            {
                url,
                width: 500,
                height: 500,
            },
        ];
    }
}

function getBiography(artist: TheAudioDB.Artist): string | undefined {
    return (
        getTextFromHtml(
            artist[`strBiography${getLang()}` as keyof TheAudioDB.Artist] ||
                artist.strBiography ||
                ''
        ) || undefined
    );
}

function getAlbumDescription(album: TheAudioDB.Album): string | undefined {
    return (
        getTextFromHtml(
            album[`strDescription${getLang()}` as keyof TheAudioDB.Album] ||
                album.strDescription ||
                ''
        ) || undefined
    );
}

function getTrackDescription(track: TheAudioDB.Track): string | undefined {
    return (
        getTextFromHtml(
            track[`strDescription${getLang()}` as keyof TheAudioDB.Track] ||
                track.strDescriptionEN ||
                ''
        ) || undefined
    );
}

function getLang(): string {
    const [lang] = navigator.language.toUpperCase().split('-');
    return lang === 'ZH' ? 'CN' : lang;
}
