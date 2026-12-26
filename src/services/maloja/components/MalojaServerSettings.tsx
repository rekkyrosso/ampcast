import React from 'react';
import DataService from 'types/DataService';
import DialogButtons from 'components/Dialog/DialogButtons';
import ExternalLink from 'components/ExternalLink';
import ServerInfo from 'components/Settings/MediaLibrarySettings/ServerInfo';

export interface MalojaServerSettingsProps {
    service: DataService;
}

export default function MalojaServerSettings({service: maloja}: MalojaServerSettingsProps) {
    return (
        <form className="maloja-server-settings" method="dialog">
            <fieldset>
                <legend>Host</legend>
                <ExternalLink href={maloja.host} />
            </fieldset>
            <ServerInfo service={maloja} />
            <DialogButtons />
        </form>
    );
}
