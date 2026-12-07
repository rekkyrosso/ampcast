import React from 'react';
import {copyToClipboard} from 'utils';
import {CopyButton} from 'components/Button';
import {DialogButtons} from 'components/Dialog';
import CredentialsInput from 'components/Settings/MediaLibrarySettings/CredentialsInput';
import ExternalLink from 'components/ExternalLink';
import {MediaServiceCredentialsProps} from 'components/Settings/MediaLibrarySettings/MediaServiceCredentials';
import soundcloudSettings from '../soundcloudSettings';
import useCredentials from './useCredentials';

export default function SoundCloudCredentials({service: soundcloud}: MediaServiceCredentialsProps) {
    const {clientId} = useCredentials();
    const callbackUrl = soundcloudSettings.redirectUri;

    return (
        <form className="soundcloud-credentials" method="dialog">
            <div className="note credentials-locked">
                <p>
                    {clientId
                        ? 'Configured on your server.'
                        : 'Client ID and secret must be configured on your server.'}
                </p>
            </div>
            {clientId ? null : (
                <fieldset className="credentials-registration">
                    <legend>Registration</legend>
                    <p>
                        <ExternalLink icon={soundcloud.icon} href={soundcloud.credentialsUrl} />
                    </p>
                </fieldset>
            )}
            {clientId ? (
                <fieldset>
                    <legend>Your App</legend>
                    <CredentialsInput
                        label="Client ID"
                        name="soundcloud-client-id"
                        defaultValue={clientId}
                        locked
                    />
                </fieldset>
            ) : null}
            {clientId ? null : (
                <fieldset className="credentials-requirements note">
                    <legend>Requirements</legend>
                    <dl className="requirements">
                        <dt>Redirect URI:</dt>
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
