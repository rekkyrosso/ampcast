import type {Observable} from 'rxjs';
import {BehaviorSubject} from 'rxjs';
import {LiteStorage, Logger} from 'utils';
import ampcastElectron from 'services/ampcastElectron';
import {maloja_api_key, maloja_host} from 'services/mediaServices/buildConfig';

export interface MalojaCredentials {
    readonly apiKey: string;
    readonly host: string;
}

const logger = new Logger('lastfmSettings');
const storage = new LiteStorage('maloja');
const credentials$ = new BehaviorSubject<MalojaCredentials>({apiKey: '', host: ''});

const malojaSettings = {
    get connectedAt(): number {
        return storage.getNumber('connectedAt');
    },

    set connectedAt(connectedAt: number) {
        storage.setNumber('connectedAt', connectedAt);
    },

    get credentialsLocked(): boolean {
        return !!maloja_api_key;
    },

    get host(): string {
        return maloja_host || storage.getString('host');
    },

    set host(host: string) {
        if (!maloja_host) {
            storage.setString('host', host);
            credentials$.next({...credentials$.value, host});
        }
    },

    get firstScrobbledAt(): string {
        return storage.getString('firstScrobbledAt');
    },

    set firstScrobbledAt(time: string) {
        storage.setString('firstScrobbledAt', time);
    },

    observeCredentials(this: unknown): Observable<MalojaCredentials> {
        return credentials$;
    },

    getCredentials(this: unknown): MalojaCredentials {
        return credentials$.value;
    },

    async getApiKey(): Promise<string> {
        if (ampcastElectron) {
            return ampcastElectron.getCredential('maloja/api_key');
        } else {
            return maloja_api_key || storage.getString('apiKey');
        }
    },

    async setApiKey(apiKey: string): Promise<void> {
        if (ampcastElectron) {
            await ampcastElectron.setCredential('maloja/api_key', apiKey);
            credentials$.next({...credentials$.value, apiKey});
        } else if (!maloja_api_key) {
            storage.setString('apiKey', apiKey);
            credentials$.next({...credentials$.value, apiKey});
        }
    },
};

malojaSettings
    .getApiKey()
    .then((apiKey) => credentials$.next({apiKey, host: malojaSettings.host}), logger.error);

export default malojaSettings;
