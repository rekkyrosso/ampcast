import React, {useCallback, useRef, useState} from 'react';
import {DialogButtons} from 'components/Dialog';
import CredentialsInput from 'components/Settings/MediaLibrarySettings/CredentialsInput';
import {MediaServiceCredentialsProps} from 'components/Settings/MediaLibrarySettings/MediaServiceCredentials';
import malojaSettings from '../malojaSettings';
import useCredentials from './useCredentials';

export default function MalojaCredentials({service: maloja}: MediaServiceCredentialsProps) {
    const ref = useRef<HTMLFormElement>(null);
    const credentials = useCredentials();
    const [host, setHost] = useState(credentials.host);
    const [apiKey, setApiKey] = useState(credentials.apiKey);
    const locked = maloja.credentialsLocked;

    const handleSubmit = useCallback(async () => {
        const newHost = host.trim().replace(/\/+$/, '');
        const newApiKey = apiKey.trim();
        const currentHost = malojaSettings.host;
        const currentApiKey = await malojaSettings.getApiKey();
        if (newHost !== currentHost || newApiKey !== currentApiKey) {
            if (maloja.isLoggedIn()) {
                await maloja.logout();
            }
            malojaSettings.host = newHost;
            if (newApiKey !== currentApiKey) {
                await malojaSettings.setApiKey(newApiKey);
            }
        }
    }, [maloja, host, apiKey]);

    return (
        <form className="maloja-credentials" method="dialog" onSubmit={handleSubmit} ref={ref}>
            <fieldset>
                <legend>Your App</legend>
                <CredentialsInput
                    locked={locked}
                    type="url"
                    label="Host"
                    name="maloja-host"
                    defaultValue={host}
                    onChange={setHost}
                    autoFocus
                />
                <CredentialsInput
                    locked={locked}
                    label="API Key"
                    name="maloja-api-key"
                    defaultValue={apiKey}
                    onChange={setApiKey}
                    secret
                />
            </fieldset>
            <DialogButtons />
        </form>
    );
}
