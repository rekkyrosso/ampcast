import Listen from 'types/Listen';
import MediaItem from 'types/MediaItem';
import Thumbnail from 'types/Thumbnail';
import {Logger} from 'utils';
import {getService} from 'services/mediaServices';
import {canScrobbleTrack, getScrobbledAt, getScrobbleAs} from 'services/scrobbleSettings';
import sonosphereSettings from './sonosphereSettings';

const logger = new Logger('sonosphereApi');

export interface SonosphereTokenValidation {
    readonly valid: boolean;
    readonly user_name?: string;
    readonly message?: string;
}

interface SonosphereImage {
    readonly '#text': string;
    readonly size?: string;
}

interface SonosphereAlbumInfo {
    readonly album?: {
        readonly image?: readonly SonosphereImage[];
    };
    readonly error?: number;
    readonly message?: string;
}

interface SonosphereTrackInfo {
    readonly track?: {
        readonly image?: readonly SonosphereImage[];
        readonly album?: {
            readonly image?: readonly SonosphereImage[];
        };
    };
    readonly error?: number;
    readonly message?: string;
}

export class SonosphereApi {
    private readonly apiHost = 'https://sonosphere.fm/1';
    // Sonosphere's Last.fm-compatible read methods are public.
    // Scrobbling uses the token-authenticated ListenBrainz API above.
    private readonly legacyApiHost = 'https://sonosphere.fm/2.0/';
    private readonly thumbnailCache = new Map<string, Promise<readonly Thumbnail[] | undefined>>();

    async validateToken(token = this.token): Promise<SonosphereTokenValidation> {
        const response = await this.request('validate-token', {method: 'GET'}, token);
        return response.json();
    }

    async getListens(params?: ListenBrainz.User.ListensParams): Promise<ListenBrainz.User.Listens> {
        return this.get<ListenBrainz.User.Listens>(
            `user/${encodeURIComponent(sonosphereSettings.userName)}/listens`,
            params
        );
    }

    async getThumbnails(
        item: MediaItem,
        signal?: AbortSignal
    ): Promise<readonly Thumbnail[] | undefined> {
        if (signal?.aborted) {
            return;
        }
        const artist = item.albumArtists?.[0] || item.artists?.[0];
        if (!artist) {
            return;
        }
        if (item.album) {
            const thumbnails = await this.getAlbumThumbnails(artist, item.album);
            if (thumbnails) {
                return thumbnails;
            }
        }
        if (item.title) {
            return this.getTrackThumbnails(artist, item.title, item.album);
        }
    }

    async scrobble(items: Listen[]): Promise<void> {
        if (items.length > 0) {
            logger.log(
                'scrobble',
                items.map((item) => item.src)
            );
            await this.post('submit-listens', {
                listen_type: items.length === 1 ? 'single' : 'import',
                payload: items.map((item) => ({
                    listened_at: item[getScrobbledAt('sonosphere')] || item.playedAt,
                    track_metadata: this.getScrobbleParams(item),
                })),
            });
        }
    }

    async updateNowPlaying(item: MediaItem): Promise<void> {
        try {
            if (canScrobbleTrack('sonosphere', item)) {
                logger.log('updateNowPlaying', item.src);
                await this.post('submit-listens', {
                    listen_type: 'playing_now',
                    payload: [
                        {
                            track_metadata: this.getScrobbleParams(item),
                        },
                    ],
                });
            }
        } catch (err) {
            logger.log('Failed to update "Now playing":', item?.src);
            logger.error(err);
        }
    }

    async get<T>(path: string, params?: object): Promise<T> {
        if (params) {
            const search = new URLSearchParams();
            for (const [key, value] of Object.entries(params)) {
                if (value !== undefined) {
                    search.set(key, String(value));
                }
            }
            path = `${path}?${search}`;
        }
        const response = await this.request(path, {method: 'GET'});
        if (response.status === 204) {
            throw response;
        }
        return response.json();
    }

    async post<T>(path: string, params: any): Promise<T> {
        const response = await this.request(path, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(params),
        });
        return response.json();
    }

    private getAlbumThumbnails(
        artist: string,
        album: string
    ): Promise<readonly Thumbnail[] | undefined> {
        return this.getCachedThumbnails(`album:${artist}:${album}`, async () => {
            const data = await this.fetchLegacy<SonosphereAlbumInfo>({
                method: 'album.getInfo',
                artist,
                album,
                autocorrect: '1',
            });
            if (data?.error) {
                return;
            }
            return this.createThumbnails(data?.album?.image);
        });
    }

    private getTrackThumbnails(
        artist: string,
        track: string,
        album: string | undefined
    ): Promise<readonly Thumbnail[] | undefined> {
        return this.getCachedThumbnails(`track:${artist}:${track}:${album || ''}`, async () => {
            const params: Record<string, string> = {
                method: 'track.getInfo',
                artist,
                track,
                autocorrect: '1',
            };
            if (album) {
                params.album = album;
            }
            const data = await this.fetchLegacy<SonosphereTrackInfo>(params);
            if (data?.error) {
                return;
            }
            return this.createThumbnails(data?.track?.album?.image || data?.track?.image);
        });
    }

    private getCachedThumbnails(
        key: string,
        fetchThumbnails: () => Promise<readonly Thumbnail[] | undefined>
    ): Promise<readonly Thumbnail[] | undefined> {
        const cached = this.thumbnailCache.get(key);
        if (cached) {
            return cached;
        }
        const thumbnails = fetchThumbnails().catch((err) => {
            this.thumbnailCache.delete(key);
            throw err;
        });
        this.thumbnailCache.set(key, thumbnails);
        if (this.thumbnailCache.size > 1000) {
            const oldestKey = this.thumbnailCache.keys().next().value;
            if (oldestKey) {
                this.thumbnailCache.delete(oldestKey);
            }
        }
        return thumbnails;
    }

    private async fetchLegacy<T>(params: Record<string, string>): Promise<T | undefined> {
        const search = new URLSearchParams({...params, format: 'json'});
        const response = await window.fetch(`${this.legacyApiHost}?${search}`);
        if (!response.ok) {
            return;
        }
        return response.json();
    }

    private createThumbnails(
        images?: readonly SonosphereImage[]
    ): readonly Thumbnail[] | undefined {
        const image =
            images?.find((image) => image.size === 'extralarge' || image.size === 'large') ||
            images?.at(-1);
        const url = image?.['#text'];
        if (!url) {
            return;
        }
        return [
            {
                url: url.replace(/^http:\/\/sonosphere\.fm\//, 'https://sonosphere.fm/'),
                width: 500,
                height: 500,
            },
        ];
    }

    private get token(): string {
        return sonosphereSettings.token;
    }

    private async request(
        path: string,
        init: RequestInit = {},
        token = this.token
    ): Promise<Response> {
        if (!token) {
            throw Error('Not logged in');
        }
        if (path.startsWith('/')) {
            path = path.slice(1);
        }
        const response = await window.fetch(`${this.apiHost}/${path}`, {
            ...init,
            headers: {
                ...init.headers,
                Authorization: `Token ${token}`,
            },
        });
        if (!response.ok) {
            throw response;
        }
        return response;
    }

    private getScrobbleParams(item: MediaItem): ListenBrainz.ListenMetadata {
        type Mutable<T> = {-readonly [P in keyof T]: T[P]};
        const info: Mutable<ListenBrainz.ListenMetadata['additional_info']> = {
            media_player: __app_name__,
            media_player_version: __app_version__,
            submission_client: __app_name__,
        };
        if (item.duration) {
            info.duration = Math.round(item.duration);
        }
        if (item.track) {
            info.tracknumber = item.track;
        }
        if (item.artist_mbids) {
            info.artist_mbids = item.artist_mbids;
        }
        if (item.release_mbid) {
            info.release_mbid = item.release_mbid;
        }
        if (item.recording_mbid) {
            info.recording_mbid = item.recording_mbid;
        }
        if (item.isrc) {
            info.isrc = item.isrc;
        }

        // From ListenBrainz API Docs:
        //
        // > Only if you cannot determine a domain for the service should you use
        // > the text-only `music_service_name` field.

        const [serviceId] = item.src.split(':');
        switch (serviceId) {
            case 'bandcamp':
                info.music_service = 'bandcamp.com';
                break;

            case 'soundcloud':
                if (item.externalUrl) {
                    info.origin_url = item.externalUrl;
                }
                info.music_service = 'soundcloud.com';
                break;

            case 'spotify':
                if (item.externalUrl) {
                    info.origin_url = item.externalUrl;
                    info.spotify_id = item.externalUrl;
                }
                info.music_service = 'spotify.com';
                break;

            case 'apple':
                if (item.externalUrl) {
                    info.origin_url = item.externalUrl;
                }
                info.music_service = 'music.apple.com';
                break;

            case 'youtube':
                if (item.externalUrl) {
                    info.origin_url = item.externalUrl;
                }
                info.music_service = 'youtube.com';
                break;

            case 'tidal':
                info.music_service = 'tidal.com';
                break;

            case 'blob':
            case 'file':
                info.music_service_name = 'Local file';
                break;

            default: {
                const service = getService(serviceId);
                if (service) {
                    info.music_service_name = service.name;
                }
            }
        }
        const {title, artist, album} = getScrobbleAs(item);
        const params: Mutable<ListenBrainz.ListenMetadata> = {
            track_name: title,
            artist_name: artist,
            additional_info: info,
        };
        if (album) {
            params.release_name = album;
        }
        return params;
    }
}

const sonosphereApi = new SonosphereApi();

export default sonosphereApi;
