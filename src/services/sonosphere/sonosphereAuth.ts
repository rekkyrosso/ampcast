import type {Observable} from 'rxjs';
import {BehaviorSubject, Subject, distinctUntilChanged, filter, map, mergeMap} from 'rxjs';
import {Logger} from 'utils';
import {getReadableErrorMessage} from 'services/errors';
import {showSonosphereLoginDialog} from './components/SonosphereLoginDialog';
import sonosphereApi from './sonosphereApi';
import sonosphereSettings from './sonosphereSettings';

const logger = new Logger('sonosphereAuth');

const accessToken$ = new BehaviorSubject('');
const connecting$ = new BehaviorSubject(false);
const connectionLogging$ = new Subject<string>();

function observeAccessToken(): Observable<string> {
    return accessToken$.pipe(distinctUntilChanged());
}

export function observeConnecting(): Observable<boolean> {
    return connecting$.pipe(distinctUntilChanged());
}

export function observeConnectionLogging(): Observable<string> {
    return connectionLogging$;
}

export function isConnected(): boolean {
    return !!sonosphereSettings.token;
}

export function isLoggedIn(): boolean {
    return accessToken$.getValue() !== '';
}

export function observeIsLoggedIn(): Observable<boolean> {
    return observeAccessToken().pipe(
        map((token) => token !== ''),
        distinctUntilChanged()
    );
}

export async function login(): Promise<void> {
    if (!isLoggedIn()) {
        logger.log('connect');
        try {
            connectionLogging$.next('');
            const returnValue = await showSonosphereLoginDialog();
            if (returnValue) {
                const {userName, token} = JSON.parse(returnValue);
                sonosphereSettings.userName = userName;
                sonosphereSettings.token = token;
                accessToken$.next(token);
            }
        } catch (err) {
            logger.error(err);
            connectionLogging$.next(`Failed to connect: '${getReadableErrorMessage(err)}'`);
        }
    }
}

export async function logout(): Promise<void> {
    logger.log('disconnect');
    sonosphereSettings.clear();
    accessToken$.next('');
}

export async function reconnect(): Promise<void> {
    const token = sonosphereSettings.token;
    if (token) {
        connecting$.next(true);
        accessToken$.next(token);
    }
}

observeAccessToken()
    .pipe(
        filter((token) => !!token),
        mergeMap(() => checkConnection())
    )
    .subscribe(logger);

async function checkConnection(): Promise<void> {
    try {
        const {valid, user_name} = await sonosphereApi.validateToken();
        if (!valid) {
            throw {status: 401};
        }
        if (user_name) {
            sonosphereSettings.userName = user_name;
        }
    } catch (err: any) {
        if (err.status === 401 || err.error === 'unauthorized') {
            sonosphereSettings.clear();
            accessToken$.next('');
            connectionLogging$.next('Not authorized');
        } else {
            logger.error(err);
        }
    } finally {
        connecting$.next(false);
    }
}
