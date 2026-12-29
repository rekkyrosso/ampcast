import {LiteStorage} from 'utils';

const storage = new LiteStorage('listenbrainz');

export default {
    get token(): string {
        return storage.getString('token');
    },

    set token(token: string) {
        storage.setString('token', token);
    },

    get userName(): string {
        // This used to be called `userId`. It's too late to change the storage id.
        return storage.getString('userId');
    },

    set userName(userName: string) {
        storage.setString('userId', userName);
    },

    get firstScrobbledAt(): string {
        return storage.getString('firstScrobbledAt');
    },

    set firstScrobbledAt(time: string) {
        storage.setString('firstScrobbledAt', time);
    },

    clear(): void {
        storage.clear();
    },
};
