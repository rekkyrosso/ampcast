import {LiteStorage} from 'utils';

export interface KoitoCredentials {
    readonly apiKey: string;
}

const storage = new LiteStorage('koito');

const koitoSettings = {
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

    get userName(): string {
        return storage.getString('userName');
    },

    set userName(userName: string) {
        storage.setString('userName', userName);
    },

    // ListenBrainz API compatibility.

    get token(): string {
        return this.apiKey;
    },
};

export default koitoSettings;
