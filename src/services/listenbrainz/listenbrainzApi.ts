import CreatePlaylistOptions from 'types/CreatePlaylistOptions';
import ItemType from 'types/ItemType';
import LinearType from 'types/LinearType';
import Listen from 'types/Listen';
import MediaItem from 'types/MediaItem';
import MediaObject from 'types/MediaObject';
import MediaPlaylist from 'types/MediaPlaylist';
import {ScrobblerId} from 'types/MediaServiceId';
import MediaType from 'types/MediaType';
import {Logger, chunk, getMediaObjectId, getProxyUrl, partition} from 'utils';
import {dispatchMetadataChanges} from 'services/metadata';
import {canScrobbleTrack, getScrobbledAt, getScrobbleAs} from 'services/scrobble/scrobbleSettings';
import {getService} from 'services/mediaServices';
import listenbrainzSettings from './listenbrainzSettings';

export class ListenBrainzApi {
    private readonly webHost = 'https://musicbrainz.org';
    private rateLimitRemainingCalls = 2;
    private rateLimitResetTime = 0;
    private logger: Logger;

    constructor(
        readonly host = 'https://api.listenbrainz.org/1',
        private readonly settings: {userName: string; token: string} = listenbrainzSettings,
        private readonly id: ScrobblerId = 'listenbrainz',
        private readonly proxy?: boolean
    ) {
        this.logger = new Logger(`${id ? id + '/' : ''}listenbrainzApi`);
    }

    async store(item: MediaItem, inLibrary: boolean): Promise<void> {
        if (item.recording_msid || item.recording_mbid) {
            const path = `feedback/recording-feedback`;
            const params: any = {score: inLibrary ? 1 : 0};
            if (item.recording_msid) {
                params.recording_msid = item.recording_msid;
            }
            if (item.recording_mbid) {
                params.recording_mbid = item.recording_mbid;
            }
            await this.post(path, params);
        }
    }

    private addMetadataLastCall = {key: '', result: [] as ListenBrainz.LookupMetadata[]};

    async search(artist: string, title: string): Promise<readonly MediaItem[]> {
        if (artist && title && this.token) {
            const metadata = await this.post<ListenBrainz.LookupMetadata[]>('metadata/lookup/', {
                recordings: [
                    {
                        recording_name: title,
                        artist_name: artist,
                    },
                    {
                        recording_name: artist,
                        artist_name: title,
                    },
                ],
            });

            return metadata
                .filter((item) => !!item.recording_mbid)
                .map((item) => ({
                    itemType: ItemType.Media,
                    mediaType: MediaType.Audio,
                    src: `listenbrainz:track:${item.recording_mbid}`,
                    title: item.recording_name,
                    artists: item.artist_credit_name ? [item.artist_credit_name] : undefined,
                    album: item.release_name ?? undefined,
                    recording_mbid: item.recording_mbid,
                    release_mbid: item.release_mbid ?? undefined,
                    artist_mbids: item.artist_mbids ?? undefined,
                    duration: 0,
                    playedAt: 0,
                }));
        }
        return [];
    }

    async addMetadata<T extends MediaItem>(item: T): Promise<T>;
    async addMetadata<T extends MediaItem>(items: readonly T[]): Promise<readonly T[]>;
    async addMetadata<T extends MediaItem>(lookup: T | readonly T[]): Promise<T | readonly T[]> {
        const isArray = Array.isArray(lookup);
        const items: readonly T[] = isArray ? lookup : [lookup];
        if (!lookup || items.length === 0 || !this.token) {
            return lookup;
        }
        try {
            // https://listenbrainz.readthedocs.io/en/latest/users/api/metadata.html
            const MAX_LOOKUPS_PER_POST = 50;
            const MAX_MAPPING_QUERY_LENGTH = 250; // I got this value from the ListenBrainz source code.
            const lookupItems = items.filter(
                ({recording_mbid, title, artists: [artist] = []}) =>
                    // `recording_mbid` is required for ListenBrainz playlists and
                    // preferred for submissions of listen data.
                    // Only search if it is `undefined`.
                    recording_mbid === undefined &&
                    artist &&
                    `${artist}${title}`.length < MAX_MAPPING_QUERY_LENGTH
            );
            if (lookupItems.length === 0) {
                return lookup;
            }

            // Map of `item.src` to `item`.
            const itemMap: Record<string, T> = items.reduce(
                (map, item) => {
                    map[item.src] = item;
                    return map;
                },
                {} as Record<string, T>
            );

            // Fetch or use cached result.
            // Caching the last result prevents repeated lookups for the same items.
            // This is a React app after all. :)
            const key = lookupItems.map((item) => item.src).join('|');
            let result: ListenBrainz.LookupMetadata[];
            if (this.addMetadataLastCall.key === key) {
                result = this.addMetadataLastCall.result;
            } else {
                const chunks = chunk(lookupItems, MAX_LOOKUPS_PER_POST).slice(0, 4); // Max four requests
                result = (
                    await Promise.all(
                        chunks.map((items) =>
                            this.post<ListenBrainz.LookupMetadata[]>('metadata/lookup/', {
                                recordings: items.map(({title, artists}) => ({
                                    recording_name: title,
                                    artist_name: artists![0],
                                })),
                            })
                        )
                    )
                ).flat();
                this.addMetadataLastCall = {key, result};
            }

            const values = result.map(
                // Make sure `recording_mbid` is not `undefined`.
                // Otherwise we might end up searching for it again.
                ({artist_mbids, recording_mbid = '', release_mbid}) => ({
                    artist_mbids,
                    recording_mbid,
                    release_mbid,
                })
            );

            // Update `itemMap` with retrieved values.
            values.forEach((values, index) => {
                const lookupItem = lookupItems[index];
                let linearType = lookupItem.linearType;
                if (values.recording_mbid && linearType === LinearType.Unknown) {
                    linearType = LinearType.MusicTrack;
                }
                (values as any).linearType = linearType;
                itemMap[lookupItem.src] = {...lookupItem, ...values, linearType};
            });

            dispatchMetadataChanges(
                values.map((values, index) => {
                    const lookupItem = lookupItems[index];
                    return {
                        match: (item: MediaObject) => (item as MediaItem).src === lookupItem.src,
                        values,
                    };
                })
            );

            const enhancedItems = items.map((item) => itemMap[item.src]);

            return isArray ? enhancedItems : enhancedItems[0];
        } catch (err) {
            this.logger.error(err);
            return lookup;
        }
    }

    async addToPlaylist<T extends MediaItem>(
        playlist: MediaPlaylist,
        items: readonly T[]
    ): Promise<void> {
        items = await this.addMetadata(items);
        items = items.filter((item) => item.recording_mbid);
        const playlist_mbid = getMediaObjectId(playlist);
        return this.post(`playlist/${playlist_mbid}/item/add`, {
            playlist: {
                track: items.map((item) => this.createPlaylistTrack(item)),
            },
        });
    }

    async clearPlaylist(playlist: MediaPlaylist, size: number): Promise<void> {
        const playlist_mbid = getMediaObjectId(playlist);
        return this.post(`playlist/${playlist_mbid}/item/delete`, {
            index: 1,
            count: size,
        });
    }

    compareForRating<T extends MediaObject>(a: T, b: T): boolean {
        const [aService] = a.src.split(':');
        const [bService] = b.src.split(':');

        if (aService !== bService) {
            return false;
        }

        switch (a.itemType) {
            case ItemType.Media:
                return (
                    a.itemType === b.itemType &&
                    ((!!a.recording_mbid && a.recording_mbid === b.recording_mbid) ||
                        (!!a.recording_msid && a.recording_msid === b.recording_msid))
                );

            case ItemType.Playlist:
                return a.src === b.src;

            default:
                return false;
        }
    }

    async createPlaylist<T extends MediaItem>(
        name: string,
        {description = '', isPublic, items = []}: CreatePlaylistOptions<T> = {}
    ): Promise<{playlist_mbid: string}> {
        const userName = this.userName;
        items = await this.addMetadata(items);
        items = items.filter((item) => item.recording_mbid);
        return this.post('playlist/create', {
            playlist: {
                extension: {
                    'https://musicbrainz.org/doc/jspf#playlist': {
                        creator: userName,
                        public: isPublic,
                    },
                },
                creator: userName,
                title: name,
                annotation: description,
                track: items.map((item) => this.createPlaylistTrack(item)),
            },
        });
    }

    async editPlaylist(playlist: MediaPlaylist): Promise<void> {
        const userName = this.userName;
        const playlist_mbid = getMediaObjectId(playlist);
        await this.post(`playlist/edit/${playlist_mbid}`, {
            playlist: {
                extension: {
                    'https://musicbrainz.org/doc/jspf#playlist': {
                        creator: userName,
                        public: !!playlist.public,
                    },
                },
                creator: userName,
                title: playlist.title,
                annotation: playlist.description || '',
            },
        });
    }

    async getInLibrary(items: readonly MediaItem[]): Promise<readonly boolean[]> {
        items = items.filter((item) => !!item.recording_msid || !!item.recording_mbid);
        if (items.length > 0) {
            const [mbids, msids] = partition(items, (item) => !!item.recording_mbid);
            const recording_mbids = mbids.map((item) => item.recording_mbid);
            const recording_msids = msids.map((item) => item.recording_msid);
            const params: any = {};
            if (recording_mbids.length > 0) {
                params.recording_mbids = recording_mbids;
            }
            if (recording_msids.length > 0) {
                params.recording_msids = recording_msids;
            }
            const {feedback} = await this.post<ListenBrainz.User.UserRecordingsFeedbackResponse>(
                `feedback/user/${this.userName}/get-feedback-for-recordings`,
                params
            );
            return items.map(
                (item) =>
                    feedback.find(
                        (feedback) =>
                            (!!item.recording_mbid &&
                                item.recording_mbid === feedback.recording_mbid) ||
                            (!!item.recording_msid &&
                                item.recording_msid === feedback.recording_msid)
                    )?.score === 1
            );
        }
        return [];
    }

    async getListeningActivity({
        range = 'all_time',
    }: ListenBrainz.Stats.ListeningActivityParams = {}): Promise<
        readonly ListenBrainz.Stats.ListeningActivity[]
    > {
        const {
            payload: {listening_activity},
        } = await this.get<ListenBrainz.Stats.ListeningActivityResponse>(
            `stats/user/${this.userName}/listening-activity`,
            {range}
        );
        return listening_activity;
    }

    async getListenCount(): Promise<number> {
        const {
            payload: {count},
        } = await this.get<ListenBrainz.User.ListenCount>(`user/${this.userName}/listen-count`);
        return count;
    }

    async getListens(params?: ListenBrainz.User.ListensParams): Promise<ListenBrainz.User.Listens> {
        const result = await this.get<ListenBrainz.User.Listens>(
            `user/${this.userName}/listens`,
            params
        );
        return result;
    }

    async scrobble(items: readonly Listen[]): Promise<void> {
        if (items.length > 0) {
            this.logger.log(
                'scrobble',
                items.map((item) => item.src)
            );
            await this.post(`submit-listens`, {
                listen_type: items.length === 1 ? 'single' : 'import',
                payload: items.map((item) => ({
                    listened_at: item[getScrobbledAt(this.id)] || item.playedAt,
                    track_metadata: this.getScrobbleParams(item),
                })),
            });
        }
    }

    async updateNowPlaying(item: MediaItem): Promise<void> {
        try {
            if (canScrobbleTrack(this.id, item)) {
                this.logger.log('updateNowPlaying', item.src);
                await this.post(`submit-listens`, {
                    listen_type: 'playing_now',
                    payload: [
                        {
                            track_metadata: this.getScrobbleParams(item),
                        },
                    ],
                });
            }
        } catch (err) {
            this.logger.log('Failed to update "Now playing":', item?.src);
            this.logger.error(err);
        }
    }

    async validateToken(token: string): Promise<void> {
        const response = await fetch(`${this.host}/validate-token`, {
            headers: {
                Accept: 'application/json',
                Authorization: `Token ${token}`,
            },
        });

        if (!response.ok) {
            throw response;
        }

        const {valid} = await response.json();

        if (!valid) {
            throw Error('Invalid token');
        }
    }

    async get<T>(path: string, params?: any, signed?: boolean): Promise<T> {
        if (params) {
            path = `${path}?${new URLSearchParams(params)}`;
        }
        return this.fetch(path, {method: 'GET'}, signed);
    }

    async post<T>(path: string, params: any): Promise<T> {
        const headers = {'Content-Type': 'application/json'};
        const body = JSON.stringify(params);
        return this.fetch(path, {method: 'POST', headers, body}, true);
    }

    private get token(): string {
        return this.settings.token;
    }

    private get userName(): string {
        return this.settings.userName;
    }

    private createPlaylistTrack(item: MediaItem) {
        const host = this.webHost;
        const recording_mbid = item.recording_mbid;
        const release_mbid = item.release_mbid || '';
        return {
            title: item.title,
            id: recording_mbid,
            identifier: recording_mbid ? `${host}/recording/${recording_mbid}` : '',
            creator: item.artists?.join(' & '),
            trackNum: item.track,
            duration: item.duration,
            extension: {
                'https://musicbrainz.org/doc/jspf#track': {
                    artist_identifiers:
                        item.artist_mbids?.map((artist_mbid) => `${host}/artist/${artist_mbid}`) ||
                        [],
                    release_identifier: release_mbid ? `${host}/release/${release_mbid}` : '',
                },
            },
            album: item.album || '',
        };
    }

    private async fetch<T>(path: string, init: RequestInit, signed = false): Promise<T> {
        if (!this.token) {
            throw Error('Not logged in');
        }

        await this.applyRateLimiting();

        if (signed) {
            init.headers = {
                ...init.headers,
                Authorization: `Token ${this.token}`,
            };
        }

        if (path.startsWith('/')) {
            path = path.slice(1);
        }

        const url = `${this.host}/${path}`;

        const response = await fetch(this.proxy ? getProxyUrl('api', url) : url, init);

        if (!response.ok || response.status === 204) {
            let err: any;
            try {
                const data = await response.json();
                if (data?.error) {
                    err = Error(data.error);
                    err.status = response.status;
                }
            } catch {
                // ignore
            }
            if (!err && response.status === 204) {
                throw Error('No content');
            }
            err = err || response;
            throw err;
        }
        const data = await response.json();
        if (data?.error) {
            throw Error(data.error);
        }

        const headers = response.headers;
        if (headers.has('x-ratelimit-remaining')) {
            this.rateLimitRemainingCalls = Number(headers.get('x-ratelimit-remaining')) || 1;
        }
        if (headers.has('x-ratelimit-reset-in')) {
            this.rateLimitResetTime =
                Date.now() + (Number(headers.get('x-ratelimit-reset-in')) || 1) * 1000;
        }

        if (this.rateLimitResetTime && this.rateLimitRemainingCalls < 5) {
            this.logger.info({
                rateLimitRemainingCalls: this.rateLimitRemainingCalls,
                rateLimitReset: new Date(this.rateLimitResetTime).toISOString(),
            });
        }

        return data;
    }

    private getScrobbleParams(item: MediaItem): ListenBrainz.ListenMetadata {
        const info: ListenBrainz.ListenMetadata['additional_info'] = {
            media_player: __app_name__,
            media_player_version: __app_version__,
            submission_client: __app_name__,
        };
        if (item.duration) {
            info.duration_ms = Math.floor(item.duration * 1000);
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
        const params: ListenBrainz.ListenMetadata = {
            track_name: title,
            artist_name: artist,
            additional_info: info,
        };
        if (album) {
            params.release_name = album;
        }
        return params;
    }

    private applyRateLimiting(): Promise<void> {
        return new Promise((resolve) => {
            if (this.rateLimitRemainingCalls) {
                this.rateLimitRemainingCalls--;
                resolve();
            } else {
                const time = this.rateLimitResetTime - Date.now();
                if (time > 0) {
                    setTimeout(resolve, time);
                } else {
                    resolve();
                }
            }
        });
    }
}

const listenbrainzApi = new ListenBrainzApi();

export default listenbrainzApi;
