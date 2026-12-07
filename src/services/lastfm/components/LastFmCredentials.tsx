import React, {useCallback, useId, useRef, useState} from 'react';
import {copyToClipboard, Logger} from 'utils';
import {CopyButton} from 'components/Button';
import {DialogButtons, error} from 'components/Dialog';
import CredentialsInput from 'components/Settings/MediaLibrarySettings/CredentialsInput';
import ExternalLink from 'components/ExternalLink';
import {MediaServiceCredentialsProps} from 'components/Settings/MediaLibrarySettings/MediaServiceCredentials';
import lastfmSettings from '../lastfmSettings';
import useCredentials from './useCredentials';
import './LastFmCredentials.scss';

const logger = new Logger('LastFmCredentials');

export default function LastFmCredentials({service: lastfm}: MediaServiceCredentialsProps) {
    const id = useId();
    const locked = lastfm.credentialsLocked;
    const {userKey, userSecret, ...credentials} = useCredentials();
    const hasCredentials = credentials.apiKey && credentials.secret;
    const [apiKey, setApiKey] = useState(locked ? credentials.apiKey : userKey);
    const [secret, setSecret] = useState(userSecret);
    const [useOwnCredentials, setUseOwnCredentials] = useState(
        () => lastfmSettings.useOwnCredentials
    );
    const useOwnCredentialsRef = useRef<HTMLInputElement>(null);
    const callbackUrl = `${location.origin}/auth/lastfm/callback/`;

    const handleSubmit = useCallback(async () => {
        if (!lastfmSettings.credentialsLocked) {
            if (
                apiKey !== userKey ||
                secret !== userSecret ||
                lastfmSettings.useOwnCredentials !== useOwnCredentials
            ) {
                lastfmSettings.useOwnCredentials = useOwnCredentials;
                if (useOwnCredentials) {
                    try {
                        if (apiKey !== userKey) {
                            await lastfmSettings.setApiKey(apiKey);
                        }
                        if (secret !== userSecret) {
                            await lastfmSettings.setSecret(secret);
                        }
                    } catch (err: any) {
                        logger.error(err);
                        await error('Failed to store credentials.');
                    }
                }
                if (lastfm.isLoggedIn()) {
                    await lastfm.logout();
                }
            }
        }
    }, [lastfm, apiKey, secret, userKey, userSecret, useOwnCredentials]);

    const handleUseOwnCredentialsChange = useCallback(() => {
        const useOwnCredentials = useOwnCredentialsRef.current!.checked;
        setUseOwnCredentials(useOwnCredentials);
    }, []);

    return (
        <form
            className="lastfm-credentials"
            method="dialog"
            onSubmit={locked ? undefined : handleSubmit}
        >
            {locked ? null : (
                <>
                    <p>
                        <input
                            type="radio"
                            name="use-credentials"
                            id={`${id}-provided-credentials`}
                            defaultChecked={!lastfmSettings.useOwnCredentials}
                            onChange={handleUseOwnCredentialsChange}
                        />
                        <label htmlFor={`${id}-provided-credentials`}>Use provided API key</label>
                    </p>
                    <p>
                        <input
                            type="radio"
                            name="use-credentials"
                            id={`${id}-own-credentials`}
                            defaultChecked={lastfmSettings.useOwnCredentials}
                            onChange={handleUseOwnCredentialsChange}
                            ref={useOwnCredentialsRef}
                        />
                        <label htmlFor={`${id}-own-credentials`}>Use my own API key</label>
                    </p>
                </>
            )}
            {locked ? (
                <div className="note credentials-locked">
                    <p>
                        {hasCredentials
                            ? 'Configured on your server.'
                            : 'API key and secret must be configured on your server.'}
                    </p>
                </div>
            ) : null}
            {!hasCredentials || !locked ? (
                <fieldset
                    className="credentials-registration"
                    disabled={!useOwnCredentials && !locked}
                >
                    <legend>Registration</legend>
                    <p>
                        <ExternalLink icon={lastfm.icon} href={lastfm.credentialsUrl} />
                    </p>
                </fieldset>
            ) : null}
            {hasCredentials || !locked ? (
                <fieldset disabled={!useOwnCredentials && !locked}>
                    <legend>Your App</legend>
                    <CredentialsInput
                        locked={locked}
                        label="API Key"
                        name="lastfm-api-key"
                        defaultValue={locked ? apiKey : userKey}
                        onChange={setApiKey}
                        secret
                    />
                    {locked ? null : (
                        <CredentialsInput
                            label="Shared Secret"
                            name="lastfm-secret"
                            defaultValue={userSecret}
                            onChange={setSecret}
                            secret
                        />
                    )}
                </fieldset>
            ) : null}
            {locked && hasCredentials ? null : (
                <fieldset
                    className="credentials-requirements note"
                    disabled={!useOwnCredentials && !locked}
                >
                    <legend>Requirements</legend>
                    <dl className="requirements">
                        <dt>Callback URL:</dt>
                        <dd className="credentials-callback">
                            <input type="text" value={callbackUrl} readOnly />
                            <CopyButton onClick={() => copyToClipboard(callbackUrl)} />
                        </dd>
                    </dl>
                </fieldset>
            )}
            <DialogButtons />
        </form>
    );
}
