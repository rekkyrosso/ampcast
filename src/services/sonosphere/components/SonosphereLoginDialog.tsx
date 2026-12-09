import React, {useCallback, useRef, useState} from 'react';
import Dialog, {DialogButtons, DialogHandle, DialogProps, showDialog} from 'components/Dialog';
import ExternalLink from 'components/ExternalLink';
import {getReadableErrorMessage} from 'services/errors';
import sonosphere from '../sonosphere';
import sonosphereApi from '../sonosphereApi';

export async function showSonosphereLoginDialog(): Promise<string> {
    return showDialog(SonosphereLoginDialog);
}

export default function SonosphereLoginDialog(props: DialogProps) {
    const dialogRef = useRef<DialogHandle>(null);
    const tokenRef = useRef<HTMLInputElement>(null);
    const [connecting, setConnecting] = useState(false);
    const [message, setMessage] = useState('');

    const handleSubmit = useCallback(async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const token = tokenRef.current!.value.trim();
        if (!token) {
            setMessage('Token required');
            return;
        }
        try {
            setConnecting(true);
            setMessage('Connecting...');
            const {valid, user_name} = await sonosphereApi.validateToken(token);
            if (!valid || !user_name) {
                throw Error('Invalid token');
            }
            dialogRef.current!.close(JSON.stringify({userName: user_name, token}));
        } catch (err) {
            setConnecting(false);
            setMessage(getReadableErrorMessage(err));
        }
    }, []);

    return (
        <Dialog
            {...props}
            className="login-dialog login-dialog-sonosphere"
            icon={sonosphere.icon}
            title="Connect to Sonosphere"
            ref={dialogRef}
        >
            <form id="sonosphere-login" method="dialog" onSubmit={handleSubmit}>
                <p className="login-dialog-help-url">
                    <ExternalLink
                        icon={sonosphere.icon}
                        href="https://sonosphere.fm/settings/applications"
                    />
                </p>
                <p>Create a ListenBrainz token in Sonosphere, then paste it below.</p>
                <div className="table-layout">
                    <p>
                        <label htmlFor="sonosphere-token">Token:</label>
                        <input
                            id="sonosphere-token"
                            name="sonosphere-token"
                            type="password"
                            autoComplete="off"
                            autoCapitalize="off"
                            spellCheck={false}
                            autoFocus
                            required
                            ref={tokenRef}
                        />
                    </p>
                </div>
                <p className={`message ${connecting ? '' : 'error'}`}>{message}</p>
                <DialogButtons submitText="Connect" disabled={connecting} />
            </form>
        </Dialog>
    );
}
