import ItemType from 'types/ItemType';
import Listen from 'types/Listen';
import MediaObject from 'types/MediaObject';
import Thumbnail from 'types/Thumbnail';
import {Logger, getProxyUrl} from 'utils';
import {ListenBrainzApi} from 'services/listenbrainz/listenbrainzApi';
import malojaSettings from './malojaSettings';

const logger = new Logger('malojaApi');

export class MalojaApi {
    private listenbrainzApi: ListenBrainzApi | undefined;

    get host(): string {
        return malojaSettings.host;
    }

    async addMetadata<T extends MediaObject>(item: T): Promise<T> {
        try {
            if (!item.src.startsWith('maloja:')) {
                return item;
            }
            switch (item.itemType) {
                case ItemType.Media:
                    if (!item.thumbnails || item.playCount === undefined) {
                        const [trackInfo, albumInfo] = await Promise.all([
                            this.getTrackInfo(item.artists, item.title),
                            this.getAlbumInfo(item.albumArtists, item.album),
                        ]);
                        let thumbnails = item.thumbnails;
                        if (!thumbnails) {
                            thumbnails = albumInfo
                                ? this.getThumbnails(`album_id=${albumInfo.id}`)
                                : trackInfo
                                  ? this.getThumbnails(`track_id=${trackInfo.id}`)
                                  : [];
                        }
                        const playCount = trackInfo?.scrobbles || 0;
                        return {...item, thumbnails, playCount};
                    }
                    break;

                case ItemType.Album:
                    if (!item.thumbnails) {
                        const albumInfo = await this.getAlbumInfo(item.artists, item.title);
                        const thumbnails = albumInfo
                            ? this.getThumbnails(`album_id=${albumInfo.id}`)
                            : [];
                        return {...item, thumbnails};
                    }
                    break;

                case ItemType.Artist:
                    if (!item.thumbnails) {
                        const artistInfo = await this.getArtistInfo(item.title);
                        const thumbnails = artistInfo
                            ? this.getThumbnails(`artist_id=${artistInfo.id}`)
                            : [];
                        return {...item, thumbnails};
                    }
            }
        } catch (err) {
            logger.error(err);
        }
        return item;
    }

    async get<T>(path: string, params?: any): Promise<T> {
        if (params) {
            path = `${path}?${new URLSearchParams(params)}`;
        }
        return this.fetch(path, {method: 'GET'});
    }

    async getAlbumInfo(
        albumartist: string | readonly string[] = '',
        albumtitle: string | undefined
    ): Promise<Maloja.AlbumInfo | undefined> {
        try {
            return albumartist && albumtitle
                ? this.get('albuminfo', {albumtitle, albumartist})
                : undefined;
        } catch (err: any) {
            if (err?.status !== 404) {
                logger.error(err);
            }
        }
    }

    async getArtistInfo(artist = ''): Promise<Maloja.ArtistInfo | undefined> {
        try {
            return artist ? this.get('artistinfo', {artist}) : undefined;
        } catch (err: any) {
            if (err?.status !== 404) {
                logger.error(err);
            }
        }
    }

    async getScrobbleCount(params?: any): Promise<number> {
        const {amount} = await this.get<{amount: number}>('numscrobbles', params);
        return amount;
    }

    async getServerInfo(): Promise<Record<string, string>> {
        const {host} = malojaSettings;
        if (!host) {
            throw Error('Host not provided');
        }
        const url = `${host}/apis/mlj_1/serverinfo`;
        const response = await fetch(url, {
            headers: {Accept: 'application/json'},
        });
        const data = await response.json();
        if (data?.error) {
            throw Error(data.error);
        }
        return {
            Version: data.versionstring,
        };
    }

    async getScrobbles(params?: any): Promise<readonly Maloja.Scrobble[]> {
        const {list} = await this.get<Maloja.Scrobbles>('scrobbles', params);
        return list;
    }

    getThumbnails(param: string): Thumbnail[] {
        return [{url: `${this.host}/image?${param}`, width: 200, height: 200}];
    }

    async getTrackInfo(
        trackartist: string | readonly string[] = '',
        title: string
    ): Promise<Maloja.TrackInfo | undefined> {
        try {
            return trackartist && title ? this.get('trackinfo', {title, trackartist}) : undefined;
        } catch (err: any) {
            if (err?.status !== 404) {
                logger.error(err);
            }
        }
    }

    async scrobble(listens: readonly Listen[]): Promise<void> {
        // Use the ListenBrainz API because it can handle multiple scrobbles.
        // If the Maloja API can handle multiple scrobbles then it is not documented.
        const {host, apiKey} = malojaSettings;
        if (!apiKey) {
            throw Error('No API key');
        }
        if (!host) {
            throw Error('Host not provided');
        }
        const listenbrainzApiHost = `${host}/apis/listenbrainz/1`;
        if (this.listenbrainzApi?.host !== listenbrainzApiHost) {
            this.listenbrainzApi = new ListenBrainzApi(
                listenbrainzApiHost,
                malojaSettings,
                true,
                'maloja'
            );
        }
        return this.listenbrainzApi.scrobble(listens);
    }

    async test(host: string, apiKey: string): Promise<void> {
        if (!apiKey) {
            throw Error('No API key');
        }
        if (!host) {
            throw Error('Host not provided');
        }
        const url = `${host}/apis/mlj_1/test?key=${apiKey}`;
        const response = await fetch(url);
        if (!response.ok) {
            let err: any;
            try {
                const data = await response.json();
                if (data?.error) {
                    err = data.error;
                }
            } catch {
                // ignore
            }
            err = err || response;
            throw err;
        }
    }

    async post<T>(path: string, params: any): Promise<T> {
        const {apiKey} = malojaSettings;
        if (!apiKey) {
            throw Error('No API key');
        }
        const headers = {'Content-Type': 'application/json'};
        const body = JSON.stringify({...params, key: apiKey});
        return this.fetch<T>(path, {method: 'POST', headers, body});
    }

    // private getScrobbleParams(listen: Listen): Maloja.ScrobbleParams {
    //     const params: Maloja.ScrobbleParams = {} as unknown as Maloja.ScrobbleParams;
    //     if (listen.scrobbleAs) {
    //         const {title, artist, album} = getScrobbleAs(listen);
    //         params.title = title;
    //         params.artist = artist;
    //         if (album) {
    //             params.album = album;
    //         }
    //     } else {
    //         params.title = listen.title;
    //         params.artists = listen.artists || ['']; // Mmm.
    //         if (listen.album) {
    //             params.album = listen.album;
    //             params.albumartists = listen.albumArtists;
    //         }
    //     }
    //     params.duration = listen.duration;
    //     params.time = listen.playedAt;
    //     return params;
    // }

    private async fetch<T>(path: string, init: RequestInit): Promise<T> {
        const {host, apiKey} = malojaSettings;
        if (!apiKey) {
            throw Error('No API key');
        }
        if (!host) {
            throw Error('Host not provided');
        }

        init.headers = {
            ...init.headers,
            Accept: 'application/json',
        };

        if (path.startsWith('/')) {
            path = path.slice(1);
        }
        path = `${path}${path.includes('?') ? '&' : '?'}key=${apiKey}`;

        const url = `${host}/apis/mlj_1/${path}`;
        const response = await fetch(getProxyUrl('api', url), init);

        if (!response.ok) {
            let err: any;
            try {
                const data = await response.json();
                if (data?.error) {
                    if (typeof data.error === 'string') {
                        err = Error(data.error);
                    } else if ('desc' in data.error) {
                        err = Error(data.error.desc);
                    } else {
                        err = data.error;
                    }
                    err.status = response.status;
                }
            } catch {
                // ignore
            }
            err = err || response;
            throw err;
        }
        const data = await response.json();
        if (data?.error) {
            throw Error(data.error);
        }
        return data;
    }
}

const malojaApi = new MalojaApi();

export default malojaApi;
