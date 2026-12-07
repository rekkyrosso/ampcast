import type {Observable} from 'rxjs';
import {BehaviorSubject} from 'rxjs';
import {LiteStorage, Logger} from 'utils';
import ampcastElectron from 'services/ampcastElectron';
import {lf_api_key, lf_api_secret} from 'services/mediaServices/buildConfig';

const logger = new Logger('lastfmSettings');

export interface LastFmCredentials {
    readonly apiKey: string;
    readonly secret: string;
    readonly userKey: string;
    readonly userSecret: string;
}

const storage = new LiteStorage('lastfm');
const credentials$ = new BehaviorSubject<LastFmCredentials>({
    apiKey: '',
    secret: '',
    userKey: '',
    userSecret: '',
});

const lastfmSettings = {
    get credentialsLocked(): boolean {
        return !ampcastElectron;
    },

    get userId(): string {
        return storage.getString('userId');
    },

    set userId(userId: string) {
        storage.setString('userId', userId);
    },

    get fullAccess(): boolean {
        return storage.getBoolean('fullAccess');
    },

    set fullAccess(fullAccess: boolean) {
        storage.setBoolean('fullAccess', fullAccess);
    },

    get useOwnCredentials(): boolean {
        return ampcastElectron ? storage.getBoolean('useOwnCredentials') : false;
    },

    set useOwnCredentials(useOwnCredentials: boolean) {
        if (ampcastElectron) {
            storage.setBoolean('useOwnCredentials', useOwnCredentials);
            const credentials = credentials$.value;
            credentials$.next({
                ...credentials,
                apiKey: useOwnCredentials ? credentials.userKey : lf_api_key,
                secret: useOwnCredentials ? credentials.userSecret : lf_api_secret,
            });
        }
    },

    get sessionKey(): string {
        return storage.getString('sessionKey');
    },

    set sessionKey(sessionKey: string) {
        storage.setString('sessionKey', sessionKey);
    },

    get firstScrobbledAt(): string {
        return storage.getString('firstScrobbledAt');
    },

    set firstScrobbledAt(time: string) {
        storage.setString('firstScrobbledAt', time);
    },

    get playCount(): number {
        return storage.getNumber('playCount');
    },

    set playCount(count: number) {
        storage.setNumber('playCount', count);
    },

    observeCredentials(this: unknown): Observable<LastFmCredentials> {
        return credentials$;
    },

    getCredentials(this: unknown): LastFmCredentials {
        return credentials$.value;
    },

    async getApiKey(): Promise<string> {
        if (ampcastElectron && this.useOwnCredentials) {
            return ampcastElectron.getCredential('lastfm/api_key');
        } else {
            return lf_api_key;
        }
    },

    async setApiKey(apiKey: string): Promise<void> {
        if (ampcastElectron) {
            await ampcastElectron.setCredential('lastfm/api_key', apiKey);
            credentials$.next({...credentials$.value, apiKey, userKey: apiKey});
        }
    },

    async getSecret(): Promise<string> {
        if (ampcastElectron && this.useOwnCredentials) {
            return ampcastElectron.getCredential('lastfm/secret');
        } else {
            return lf_api_secret;
        }
    },

    async setSecret(secret: string): Promise<void> {
        if (ampcastElectron) {
            await ampcastElectron.setCredential('lastfm/secret', secret);
            credentials$.next({...credentials$.value, secret, userSecret: secret});
        }
    },

    clear(): void {
        const useOwnCredentials = this.useOwnCredentials;
        storage.clear();
        this.useOwnCredentials = useOwnCredentials; // Restore.
    },
};

Promise.all([
    lastfmSettings.getApiKey(),
    lastfmSettings.getSecret(),
    ampcastElectron?.getCredential('lastfm/api_key'),
    ampcastElectron?.getCredential('lastfm/secret'),
]).then(
    ([apiKey, secret, userKey = '', userSecret = '']) =>
        credentials$.next({apiKey, secret, userKey, userSecret}),
    logger.error
);

export default lastfmSettings;
