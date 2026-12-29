import Listen from 'types/Listen';
import MediaItem from 'types/MediaItem';
import {getProxyUrl} from 'utils';
import {ListenBrainzApi} from 'services/listenbrainz/listenbrainzApi';
import koitoSettings from './koitoSettings';

export class KoitoApi {
    #listenbrainzApi: ListenBrainzApi | undefined;

    get host(): string {
        return koitoSettings.host;
    }

    async get<T>(path: string, params?: any): Promise<T> {
        if (params) {
            path = `${path}?${new URLSearchParams(params)}`;
        }
        return this.fetch(path, {method: 'GET'});
    }

    async getFirstScrobbledAt(): Promise<string> {
        const data = await this.get<{time: string}>('first-activity');
        return data.time;
    }

    async getNowPlaying(): Promise<Koito.NowPlaying | undefined> {
        const nowPlaying = await this.get<Koito.NowPlaying>('now-playing');
        return nowPlaying.currently_playing ? nowPlaying : undefined;
    }

    async scrobble(listens: readonly Listen[]): Promise<void> {
        if (!koitoSettings.apiKey) {
            throw Error('No API key');
        }
        return this.listenbrainzApi.scrobble(listens);
    }

    async updateNowPlaying(item: MediaItem): Promise<void> {
        if (!koitoSettings.apiKey) {
            throw Error('No API key');
        }
        return this.listenbrainzApi.updateNowPlaying(item);
    }

    async validateApiKey(apiKey: string): Promise<void> {
        if (!apiKey) {
            throw Error('No API key');
        }
        if (!this.host) {
            throw Error('Host not provided');
        }
        await this.listenbrainzApi.validateToken(apiKey);
    }

    private get listenbrainzApi(): ListenBrainzApi {
        const listenbrainzApiHost = `${this.host}/apis/listenbrainz/1`;
        if (this.#listenbrainzApi?.host !== listenbrainzApiHost) {
            this.#listenbrainzApi = new ListenBrainzApi(
                listenbrainzApiHost,
                koitoSettings,
                'koito'
            );
        }
        return this.#listenbrainzApi;
    }

    private async fetch<T>(path: string, init: RequestInit): Promise<T> {
        const {host, apiKey} = koitoSettings;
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

        const url = `${host}/apis/web/v1/${path}`;
        const response = await fetch(getProxyUrl('api', url), init);

        if (!response.ok) {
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

const koitoApi = new KoitoApi();

export default koitoApi;
