import {LiteStorage} from 'utils';
import {maloja_api_key, maloja_host} from 'services/mediaServices/buildConfig';

export interface MalojaCredentials {
    readonly apiKey: string;
}

const storage = new LiteStorage('maloja');

const malojaSettings = {
    get apiKey(): string {
        return maloja_api_key || storage.getString('apiKey');
    },

    set apiKey(apiKey: string) {
        if (!maloja_api_key) {
            storage.setString('apiKey', apiKey);
        }
    },

    get firstScrobbledAt(): string {
        return storage.getString('firstScrobbledAt');
    },

    set firstScrobbledAt(time: string) {
        storage.setString('firstScrobbledAt', time);
    },

    get host(): string {
        return maloja_host || storage.getString('host');
    },

    set host(host: string) {
        if (!maloja_host) {
            storage.setString('host', host);
        }
    },

    // ListenBrainz API compatibility.

    get token(): string {
        return this.apiKey;
    },

    get userName(): string {
        return '';
    },
};

export default malojaSettings;
