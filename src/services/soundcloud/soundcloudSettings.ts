import type {Observable} from 'rxjs';
import {BehaviorSubject} from 'rxjs';
import {browser, LiteStorage} from 'utils';
import {appUrl} from 'services/constants';
import {sc_client_id} from 'services/mediaServices/buildConfig';

export interface SoundCloudCredentials {
    readonly clientId: string;
}

const authStorage = new LiteStorage('soundcloud/auth');
const userStorage = new LiteStorage('soundcloud/user', 'memory');
const credentials$ = new BehaviorSubject<SoundCloudCredentials>({clientId: sc_client_id});

const soundcloudSettings = {
    get authHost(): string {
        return `${location.origin}/soundcloud`;
    },

    get clientId(): string {
        return sc_client_id;
    },

    get codeVerifier(): string {
        return authStorage.getString('code_verifier');
    },

    set codeVerifier(code_verifier: string) {
        authStorage.setString('code_verifier', code_verifier);
    },

    get credentialsLocked(): boolean {
        return true;
    },

    get redirectUri(): string {
        const authCallback = 'auth/soundcloud/callback/';
        if (browser.isAmpcastApp || browser.isElectron) {
            return `${appUrl}/${authCallback}`;
        } else {
            return `${location.origin}/${authCallback}`;
        }
    },

    get token(): SoundCloud.Token | null {
        return authStorage.getJson('token');
    },

    set token(token: SoundCloud.Token | null) {
        authStorage.setJson('token', token);
    },

    get tokenExpiresAt(): number {
        return authStorage.getNumber('tokenExpiresAt');
    },

    set tokenExpiresAt(expiresAt: number) {
        authStorage.setNumber('tokenExpiresAt', expiresAt);
    },

    get userId(): number {
        return userStorage.getNumber('userId');
    },

    set userId(userId: number) {
        userStorage.setNumber('userId', userId);
    },

    observeCredentials(this: unknown): Observable<SoundCloudCredentials> {
        return credentials$;
    },

    getCredentials(this: unknown): SoundCloudCredentials {
        return credentials$.value;
    },

    clear(): void {
        authStorage.removeItem('token');
        authStorage.removeItem('tokenExpiresAt');
        userStorage.clear();
    },
};

export default soundcloudSettings;
