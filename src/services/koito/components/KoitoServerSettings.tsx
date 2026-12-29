import React from 'react';
import DataService from 'types/DataService';
import DialogButtons from 'components/Dialog/DialogButtons';
import ExternalLink from 'components/ExternalLink';
import ServerInfo from 'components/Settings/MediaLibrarySettings/ServerInfo';

export interface KoitoServerSettingsProps {
    service: DataService;
}

export default function KoitoServerSettings({service: koito}: KoitoServerSettingsProps) {
    return (
        <form className="koito-server-settings" method="dialog">
            <fieldset>
                <legend>Host</legend>
                <ExternalLink href={koito.host} />
            </fieldset>
            <ServerInfo service={koito} />
            <DialogButtons />
        </form>
    );
}
