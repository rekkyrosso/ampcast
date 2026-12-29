import React, {useCallback} from 'react';
import {showDialog, DialogProps} from 'components/Dialog';
import LoginDialog from 'components/Login/LoginDialog';
import listenbrainzSettings from '../listenbrainzSettings';
import listenbrainz from '../listenbrainz';

export async function showListenBrainzLoginDialog(): Promise<string> {
    return showDialog(ListenBrainzLoginDialog);
}

export default function ListenBrainzLoginDialog(props: DialogProps) {
    const login = useCallback(async (host: string, userName: string, token: string) => {
        return JSON.stringify({userName, token});
    }, []);

    return (
        <LoginDialog
            {...props}
            service={listenbrainz}
            settings={listenbrainzSettings}
            login={login}
            helpUrl="https://listenbrainz.org/profile/"
            passwordLabel="Token"
        />
    );
}
