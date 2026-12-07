import React from 'react';
import {browser} from 'utils';
import {dockerUrl, downloadUrl} from 'services/constants';
import {getService} from 'services/mediaServices';
import CredentialsButton from 'components/Login/CredentialsButton';
import ExternalLink from 'components/ExternalLink';
import './LastFmProRequired.scss';

export default function LastFmProRequired() {
    const lastfm = getService('lastfm')!;

    return (
        <div className="lastfm-pro-required">
            <p>The provided API key is for scrobbling only.</p>
            {browser.isAmpcastApp ? (
                <p>
                    You can provide your own API key in the{' '}
                    <ExternalLink href={downloadUrl}>desktop app</ExternalLink> and
                    <br />
                    the <ExternalLink href={dockerUrl}>docker image</ExternalLink>.
                </p>
            ) : browser.isElectron ? (
                <CredentialsButton service={lastfm}>Edit credentials…</CredentialsButton>
            ) : null}
        </div>
    );
}
