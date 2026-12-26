import type {Observable} from 'rxjs';
import {BehaviorSubject, Subject, distinctUntilChanged, filter, map, mergeMap} from 'rxjs';
import {Logger} from 'utils';
import {getReadableErrorMessage} from 'services/errors';
import {showMalojaLoginDialog} from './components/MalojaLoginDialog';
import malojaApi from './malojaApi';
import malojaSettings from './malojaSettings';

const logger = new Logger('malojaAuth');

const apiKey$ = new BehaviorSubject('');
const connecting$ = new BehaviorSubject(false);
const connectionLogging$ = new Subject<string>();

function observeApiKey(): Observable<string> {
    return apiKey$.pipe(distinctUntilChanged());
}

export function observeConnecting(): Observable<boolean> {
    return connecting$.pipe(distinctUntilChanged());
}

export function observeConnectionLogging(): Observable<string> {
    return connectionLogging$;
}

export function isConnected(): boolean {
    return !!malojaSettings.apiKey;
}

export function isLoggedIn(): boolean {
    return apiKey$.value !== '';
}

export function observeIsLoggedIn(): Observable<boolean> {
    return observeApiKey().pipe(
        map((apiKey) => apiKey !== ''),
        distinctUntilChanged()
    );
}

export async function login(): Promise<void> {
    if (!isLoggedIn()) {
        logger.log('connect');
        try {
            connectionLogging$.next('');
            const returnValue = await showMalojaLoginDialog();
            if (returnValue) {
                const {apiKey} = JSON.parse(returnValue);
                malojaSettings.apiKey = apiKey;
                apiKey$.next(apiKey);
            }
        } catch (err) {
            logger.error(err);
            connectionLogging$.next(`Failed to connect: '${getReadableErrorMessage(err)}'`);
        }
    }
}

export async function logout(): Promise<void> {
    logger.log('disconnect');
    malojaSettings.apiKey = '';
    apiKey$.next('');
}

export async function reconnect(): Promise<void> {
    const apiKey = malojaSettings.apiKey;
    if (apiKey) {
        connecting$.next(true);
        apiKey$.next(apiKey);
    }
}

observeApiKey()
    .pipe(
        filter((apiKey) => !!apiKey),
        mergeMap(() => checkConnection())
    )
    .subscribe(logger);

async function checkConnection(): Promise<void> {
    try {
        const {host, apiKey} = malojaSettings;
        await malojaApi.test(host, apiKey);
    } catch (err: any) {
        connectionLogging$.next('Not authorized');
        connectionLogging$.next(`Failed to connect: '${getReadableErrorMessage(err)}'`);
    } finally {
        connecting$.next(false);
    }
}
