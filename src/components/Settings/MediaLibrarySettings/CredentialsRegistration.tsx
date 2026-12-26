import React from 'react';
import ExternalLink from 'components/ExternalLink';
import {IconName} from 'components/Icon';
import {MediaServiceCredentialsProps} from './MediaServiceCredentials';

export interface CredentialsRegistrationProps extends MediaServiceCredentialsProps {
    icon?: IconName;
    url?: string;
    disabled?: boolean;
}

export default function CredentialsRegistration({
    service,
    icon = service.id,
    url = service.credentialsUrl,
    disabled,
}: CredentialsRegistrationProps) {
    return service.credentialsLocked ? (
        <div className="note credentials-locked">
            <p>Configured on your server.</p>
        </div>
    ) : url ? (
        <fieldset className="credentials-registration" disabled={disabled}>
            <legend>Registration</legend>
            <p>
                <ExternalLink icon={icon} href={url} />
            </p>
        </fieldset>
    ) : null;
}
