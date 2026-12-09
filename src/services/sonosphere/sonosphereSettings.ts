import {LiteStorage} from 'utils';

const storage = new LiteStorage('sonosphere');

export default {
    get token(): string {
        return storage.getString('token');
    },

    set token(token: string) {
        storage.setString('token', token);
    },

    get userName(): string {
        return storage.getString('userId');
    },

    set userName(userId: string) {
        storage.setString('userId', userId);
    },

    clear(): void {
        storage.clear();
    },
};
