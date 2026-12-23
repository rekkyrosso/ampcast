import React from 'react';
import MediaService from 'types/MediaService';
import MediaServiceId from 'types/MediaServiceId';
import {getService} from 'services/mediaServices';
import Dialog, {DialogProps, showDialog} from 'components/Dialog';
import MediaServiceCredentials from './MediaServiceCredentials';
import './CredentialsDialog.scss';

export async function showCredentialsDialog(service: MediaService | MediaServiceId): Promise<void> {
    if (typeof service === 'string') {
        service = getService(service) as MediaService;
    }
    if (!service) {
        throw Error('Service not found');
    }
    await showDialog(
        (props: DialogProps) => <CredentialsDialog {...props} service={service} />,
        true
    );
}

export interface CredentialsDialogProps extends DialogProps {
    service: MediaService;
}

export default function CredentialsDialog({service, ...props}: CredentialsDialogProps) {
    return (
        <Dialog
            {...props}
            className={`credentials-dialog credentials-dialog-${service.id}`}
            icon={service.icon}
            title={`${service.name} Credentials`}
        >
            <MediaServiceCredentials service={service} />
        </Dialog>
    );
}
