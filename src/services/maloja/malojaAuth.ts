import type {Observable} from 'rxjs';
import {BehaviorSubject, Subject, distinctUntilChanged} from 'rxjs';
import {Logger} from 'utils';
import {getReadableErrorMessage} from 'services/errors';
import {showCredentialsDialog} from 'components/Settings/MediaLibrarySettings/CredentialsDialog';
import malojaApi from './malojaApi';
import malojaSettings from './malojaSettings';

const logger = new Logger('malojaAuth');

const isLoggedIn$ = new BehaviorSubject(false);
const connecting$ = new BehaviorSubject(false);
const connectionLogging$ = new Subject<string>();

export function observeConnecting(): Observable<boolean> {
    return connecting$.pipe(distinctUntilChanged());
}

export function observeConnectionLogging(): Observable<string> {
    return connectionLogging$;
}

export function isConnected(): boolean {
    return !!malojaSettings.connectedAt;
}

export function isLoggedIn(): boolean {
    return isLoggedIn$.value;
}

export function observeIsLoggedIn(): Observable<boolean> {
    return isLoggedIn$.pipe(distinctUntilChanged());
}

export async function login(): Promise<void> {
    if (!isLoggedIn()) {
        logger.log('connect');
        try {
            connectionLogging$.next('');
            await showCredentialsDialog('maloja');
            const isLoggedIn = await checkConnection();
            isLoggedIn$.next(isLoggedIn);
            malojaSettings.connectedAt = isLoggedIn ? Date.now() : 0;
        } catch (err) {
            logger.error(err);
            connectionLogging$.next(`Failed to connect: '${getReadableErrorMessage(err)}'`);
        }
    }
}

export async function logout(): Promise<void> {
    logger.log('disconnect');
    malojaSettings.connectedAt = 0;
    isLoggedIn$.next(false);
}

export async function reconnect(): Promise<void> {
    const isLoggedIn = await checkConnection();
    isLoggedIn$.next(isLoggedIn);
}

async function checkConnection(): Promise<boolean> {
    try {
        const host = malojaSettings.host;
        const apiKey = await malojaSettings.getApiKey();
        if (host && apiKey) {
            connecting$.next(true);
            await malojaApi.test(host, apiKey);
            return true;
        } else {
            return false;
        }
    } catch (err: any) {
        if (err.status === 401) {
            connectionLogging$.next('Not authorized');
        } else {
            logger.error(err);
        }
        return false;
    } finally {
        connecting$.next(false);
    }
}
