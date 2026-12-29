import md5 from 'md5';
import {nanoid} from 'nanoid';
import ItemType from 'types/ItemType';
import Listen from 'types/Listen';
import MediaAlbum from 'types/MediaAlbum';
import MediaItem from 'types/MediaItem';
import MediaType from 'types/MediaType';
import Thumbnail from 'types/Thumbnail';
import {Logger, exists} from 'utils';
import {LastFmProRequiredError} from 'services/errors';
import {canScrobbleTrack, getScrobbledAt, getScrobbleAs} from 'services/scrobble/scrobbleSettings';
import {AddMetadataOptions, bestOf, isSameTrack} from 'services/metadata';
import lastfmSettings from './lastfmSettings';

const logger = new Logger('lastfmApi');

interface InfoOptions {
    autoCorrect?: boolean;
    username?: string;
    signal?: AbortSignal;
}

export class LastFmApi {
    private readonly host = `https://ws.audioscrobbler.com/2.0`;
    private readonly placeholderImage = '2a96cbd8b46e442fc41c2b86b821562f.png';

    get fullAccess(): boolean {
        return lastfmSettings.fullAccess;
    }

    async getSignature(params: Record<string, string>): Promise<string> {
        const secret = await lastfmSettings.getSecret();
        const keys = Object.keys(params);
        let text = '';
        keys.sort();
        keys.forEach((key) => (text += key + params[key]));
        return md5(text + secret);
    }

    async scrobble(items: readonly Listen[]): Promise<void> {
        if (items.length > 0) {
            logger.log(
                'scrobble',
                items.map((item) => item.src)
            );
            const method = 'track.scrobble';
            if (items.length === 1) {
                const item = items[0];
                const timestamp = String(item[getScrobbledAt('lastfm')] || item.playedAt);
                await this.post({
                    method,
                    timestamp,
                    ...this.getScrobbleParams(item),
                });
            } else {
                const body: Record<string, string> = {};
                items.forEach((item, index) => {
                    const params = this.getScrobbleParams(item);
                    body[`timestamp[${index}]`] = String(item.playedAt);
                    Object.keys(params).forEach((key) => {
                        body[`${key}[${index}]`] = params[key];
                    });
                });
                await this.post({method, ...body});
            }
        }
    }

    async updateNowPlaying(item: MediaItem): Promise<void> {
        try {
            if (canScrobbleTrack('lastfm', item)) {
                logger.log('updateNowPlaying', item.src);
                await this.post({
                    method: 'track.updateNowPlaying',
                    ...this.getScrobbleParams(item),
                });
            }
        } catch (err) {
            logger.log('Failed to update "Now playing":', item?.src);
            logger.error(err);
        }
    }

    async addMetadata<T extends MediaItem>(
        item: T,
        {overWrite, strictMatch}: AddMetadataOptions = {},
        signal?: AbortSignal
    ): Promise<T> {
        if (!this.fullAccess) {
            return item;
        }
        try {
            const {title, artists: [artist] = []} = item;
            const trackInfo = await this.getTrackInfo(title, artist, {
                signal,
                autoCorrect: !strictMatch,
            });
            if (trackInfo) {
                const track = this.createMediaItem(trackInfo);
                if (isSameTrack(item, track, strictMatch)) {
                    if (overWrite) {
                        // Prefer this metadata.
                        // eslint-disable-next-line @typescript-eslint/no-unused-vars
                        const {src, externalUrl, playedAt, ...values} = track;
                        return bestOf(values as T, item);
                    } else {
                        return bestOf(item, track as Partial<T>);
                    }
                }
            }
        } catch (err) {
            logger.error(err);
        }
        return item;
    }

    async getArtistTopTracks(
        artist: string,
        mbid = '',
        limit = 20
    ): Promise<readonly LastFm.Track[]> {
        const {toptracks} = await this.get<{toptracks: any}>({
            method: 'artist.getTopTracks',
            artist,
            mbid,
            limit,
        });
        return toptracks.track;
    }

    async getSimilarArtists(
        artist: string,
        mbid = '',
        limit = 20
    ): Promise<readonly LastFm.Artist[]> {
        const {similarartists} = await this.get<{similarartists: any}>({
            method: 'artist.getSimilar',
            artist,
            mbid,
            autocorrect: '1',
            limit,
        });
        return similarartists.artist;
    }

    async getThumbnails(
        item: MediaAlbum | MediaItem,
        signal?: AbortSignal
    ): Promise<readonly Thumbnail[] | undefined> {
        if (!this.fullAccess) {
            return;
        }
        let thumbnails: readonly Thumbnail[] | undefined;
        let album: string | undefined;
        let artist: string | undefined;
        if (item.itemType === ItemType.Album) {
            album = item.title;
            artist = item.artists?.[0];
        } else {
            album = item.album;
            artist = item.albumArtists?.[0] || item.artists?.[0];
        }
        if (album && artist) {
            const albumInfo = await this.getAlbumInfo(album, artist, {signal, autoCorrect: true});
            thumbnails = this.createThumbnails(albumInfo?.image);
        }
        if (!thumbnails && item.itemType === ItemType.Media) {
            const trackInfo = await this.getTrackInfo(item.title, artist, {
                signal,
                autoCorrect: true,
            });
            thumbnails =
                this.createThumbnails(trackInfo?.image) ||
                this.createThumbnails(trackInfo?.album?.image);
        }
        return thumbnails;
    }

    async getAlbumInfo(
        title: string,
        artist: string | undefined,
        {autoCorrect, signal, ...options}: InfoOptions = {}
    ): Promise<LastFm.AlbumInfo | undefined> {
        if (!this.fullAccess) {
            return;
        }
        try {
            if (artist) {
                const params: Record<string, string> = {
                    method: 'album.getInfo',
                    artist,
                    album: title,
                    autocorrect: autoCorrect ? '1' : '0',
                    ...options,
                };
                const {album} = await this.get<LastFm.AlbumInfoResponse>(params, signal);
                if (album) {
                    if ('error' in album) {
                        throw Error((album.error as any)?.message || 'Not found');
                    }
                    return album;
                }
            }
        } catch (err) {
            if (err !== 'Cancelled') {
                logger.error(err);
            }
        }
    }

    async getArtistInfo(
        title: string,
        {autoCorrect, signal, ...options}: InfoOptions = {}
    ): Promise<LastFm.ArtistInfo | undefined> {
        if (!this.fullAccess) {
            return;
        }
        try {
            const params: Record<string, string> = {
                method: 'artist.getInfo',
                artist: title,
                autocorrect: autoCorrect ? '1' : '0',
                ...options,
            };
            const {artist} = await this.get<LastFm.ArtistInfoResponse>(params, signal);
            if (artist) {
                if ('error' in artist) {
                    throw Error((artist.error as any)?.message || 'Not found');
                }
                return artist;
            }
        } catch (err) {
            if (err !== 'Cancelled') {
                logger.error(err);
            }
        }
    }

    async getTrackInfo(
        title: string,
        artist: string | undefined,
        {autoCorrect, signal, ...options}: InfoOptions = {}
    ): Promise<LastFm.TrackInfo | undefined> {
        if (!this.fullAccess) {
            return;
        }
        try {
            if (artist) {
                const params: Record<string, string> = {
                    method: 'track.getInfo',
                    artist: artist,
                    track: title,
                    autocorrect: autoCorrect ? '1' : '0',
                    ...options,
                };

                const {track} = await this.get<LastFm.TrackInfoResponse>(params, signal);
                if (track) {
                    if ('error' in track) {
                        throw Error((track.error as any)?.message || 'Not found');
                    }
                    return track;
                }
            }
        } catch (err) {
            if (err !== 'Cancelled') {
                logger.error(err);
            }
        }
    }

    async getUserInfo(): Promise<LastFm.UserInfo> {
        return this.get({method: 'user.getInfo'});
    }

    createThumbnails(thumbs?: readonly LastFm.Thumbnail[]): Thumbnail[] | undefined {
        const thumbnails = thumbs
            ? [this.createThumbnail(thumbs[2], 174), this.createThumbnail(thumbs[3], 300)].filter(
                  exists
              )
            : [];

        return thumbnails.length === 0 ? undefined : thumbnails;
    }

    async search(query: string): Promise<readonly MediaItem[]> {
        if (!this.fullAccess) {
            return [];
        }
        try {
            const {
                results: {trackmatches: {track: tracks = []} = {}},
            } = await this.get<LastFm.TrackSearch>({
                method: 'track.search',
                track: query,
                limit: 20,
            });
            return tracks.map((track) => ({
                itemType: ItemType.Media,
                mediaType: MediaType.Audio,
                src: `lastfm:track:${nanoid()}`,
                title: track.name,
                artists: track?.artist ? [track.artist] : undefined,
                duration: 0,
                playedAt: 0,
                thumbnails: this.createThumbnails(track.image),
            }));
        } catch (err) {
            logger.error(err);
            return [];
        }
    }

    async get<T>(params: any, signal?: AbortSignal): Promise<T> {
        const api_key = await lastfmSettings.getApiKey();
        if (!api_key) {
            throw Error('No API key');
        }
        if (!this.fullAccess && params?.method !== 'user.getInfo') {
            throw new LastFmProRequiredError();
        }
        const path = `${this.host}?${new URLSearchParams({
            ...params,
            api_key,
            format: 'json',
        })}`;
        const response = await fetch(path, {method: 'GET', signal});
        if (!response.ok) {
            let err: any;
            try {
                err = await response.json();
            } catch {
                // ignore
            }
            err = err || response;
            throw err;
        }
        return response.json();
    }

    async post(params: Record<string, string>): Promise<Response> {
        const api_key = await lastfmSettings.getApiKey();
        if (!api_key) {
            throw Error('No API key');
        }
        const {sessionKey: sk} = lastfmSettings;
        if (!sk) {
            throw Error('Not logged in');
        }
        params = {...params, api_key, sk};
        const headers = {'Content-Type': 'application/x-www-form-urlencoded'};
        const api_sig = await this.getSignature(params);
        const body = `${new URLSearchParams(params)}&api_sig=${api_sig}`;
        const response = await fetch(this.host, {method: 'POST', headers, body});
        if (!response.ok) {
            let err: any;
            try {
                err = await response.json();
            } catch {
                // ignore
            }
            err = err || response;
            throw err;
        }
        return response;
    }

    private getScrobbleParams(item: MediaItem): Record<string, string> {
        const params: Record<string, string> = {};
        const {title, artist, album} = getScrobbleAs(item);
        params.track = title;
        params.artist = artist;
        if (album) {
            params.album = album;
            if (item.albumArtists) {
                params.albumArtist = item.albumArtists.join(', ');
            }
        }
        if (item.duration) {
            params.duration = String(Math.round(item.duration));
        }
        if (item.track) {
            params.trackNumber = String(item.track);
        }
        if (item.track_mbid) {
            params.mbid = item.track_mbid;
        }
        if (item.linearType) {
            // Radio playback.
            params.chosenByUser = '0';
        }
        return params;
    }

    private createMediaItem(track: LastFm.TrackInfo): MediaItem {
        const {album, artist} = track;
        return {
            itemType: ItemType.Media,
            mediaType: MediaType.Audio,
            src: `lastfm:track:${nanoid()}`,
            title: track.name,
            artists: artist?.name ? [artist.name] : undefined,
            album: album?.title || undefined,
            albumArtists: album?.artist ? [album.artist] : undefined,
            artist_mbids: artist?.mbid ? [artist.mbid] : undefined,
            release_mbid: album?.mbid || undefined,
            recording_mbid: track.mbid || undefined,
            duration: Number(track.duration) / 1000 || 0,
            playedAt: 0,
            thumbnails: this.createThumbnails(track.image || album?.image),
        };
    }

    private createThumbnail(
        thumb: LastFm.Thumbnail,
        width: number,
        height = width
    ): Thumbnail | undefined {
        if (thumb) {
            const url = thumb['#text'] as string;
            if (url && !url.endsWith(this.placeholderImage)) {
                return {url, width, height};
            }
        }
    }
}

const lastfmApi = new LastFmApi();

export default lastfmApi;
