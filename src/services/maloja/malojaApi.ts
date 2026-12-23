import Listen from 'types/Listen';
import MediaItem from 'types/MediaItem';
import {Logger} from 'utils';
import malojaSettings from './malojaSettings';

const logger = new Logger('malojaApi');

export class MalojaApi {
    async getListenCount(): Promise<number> {
        return 0;
    }

    async getListens(): Promise<any[]> {
        return [];
    }

    async scrobble(items: Listen[]): Promise<void> {
        logger.log('scrobble', {items});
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
            throw response;
        }
        const data = await response.json();
        if (data?.error) {
            throw data.error;
        }
    }

    async updateNowPlaying(item: MediaItem): Promise<void> {
        logger.log('updateNowPlaying', {item});
    }

    async get<T>(path: string, params?: any): Promise<T> {
        if (params) {
            path = `${path}?${new URLSearchParams(params)}`;
        }
        const response = await this.fetch(path, {method: 'GET'});
        if (!response.ok || response.status === 204) {
            throw response;
        }
        return response.json();
    }

    async post<T>(path: string, params: any): Promise<T> {
        const headers = {'Content-Type': 'application/json'};
        const body = JSON.stringify(params);
        const response = await this.fetch(path, {method: 'POST', headers, body});
        return response.json();
    }

    private get host(): string {
        return malojaSettings.host;
    }

    private async fetch(path: string, init: RequestInit): Promise<Response> {
        const apiKey = await malojaSettings.getApiKey();
        if (!apiKey) {
            throw Error('No API key');
        }

        init.headers = {
            ...init.headers,
            Accept: 'application/json',
        };

        if (path.startsWith('/')) {
            path = path.slice(1);
        }

        const url = `${this.host}/apis/mlj_1/${path}?key=${apiKey}`;
        const response = await fetch(url, init);

        if (!response.ok) {
            throw response;
        }

        return response;
    }
}

const malojaApi = new MalojaApi();

export default malojaApi;
