import {LiteStorage} from 'utils';

export interface MalojaCredentials {
    readonly apiKey: string;
}

const storage = new LiteStorage('maloja');

const malojaSettings = {
    get apiKey(): string {
        return storage.getString('apiKey');
    },

    set apiKey(apiKey: string) {
        storage.setString('apiKey', apiKey);
    },

    get firstScrobbledAt(): string {
        return storage.getString('firstScrobbledAt');
    },

    set firstScrobbledAt(time: string) {
        storage.setString('firstScrobbledAt', time);
    },

    get host(): string {
        return storage.getString('host');
    },

    set host(host: string) {
        storage.setString('host', host);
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
