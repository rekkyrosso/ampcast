import type {Observable} from 'rxjs';
import {BehaviorSubject, Subject, distinctUntilChanged, filter, map, mergeMap} from 'rxjs';
import {Logger} from 'utils';
import {getReadableErrorMessage} from 'services/errors';
import {showKoitoLoginDialog} from './components/KoitoLoginDialog';
import koitoApi from './koitoApi';
import koitoSettings from './koitoSettings';

const logger = new Logger('koitoAuth');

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
    return !!koitoSettings.apiKey;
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
            const returnValue = await showKoitoLoginDialog();
            if (returnValue) {
                const {host, userName, apiKey} = JSON.parse(returnValue);
                koitoSettings.host = host;
                koitoSettings.userName = userName;
                koitoSettings.apiKey = apiKey;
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
    koitoSettings.apiKey = '';
    apiKey$.next('');
}

export async function reconnect(): Promise<void> {
    const apiKey = koitoSettings.apiKey;
    if (apiKey) {
        connecting$.next(true);
        apiKey$.next(apiKey);
    }
}

observeApiKey()
    .pipe(
        filter((apiKey) => !!apiKey),
        mergeMap((apiKey) => checkConnection(apiKey))
    )
    .subscribe(logger);

async function checkConnection(apiKey: string): Promise<void> {
    try {
        await koitoApi.validateApiKey(apiKey);
    } catch (err: any) {
        logger.error(err);
        connectionLogging$.next(`Failed to connect: '${getReadableErrorMessage(err)}'`);
    }
    connecting$.next(false);
}
