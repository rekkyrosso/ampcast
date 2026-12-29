import React, {useCallback} from 'react';
import {showDialog, DialogProps} from 'components/Dialog';
import LoginDialog from 'components/Login/LoginDialog';
import koitoSettings from '../koitoSettings';
import koito from '../koito';

export async function showKoitoLoginDialog(): Promise<string> {
    return showDialog(KoitoLoginDialog);
}

export default function KoitoLoginDialog(props: DialogProps) {
    const login = useCallback(async (host: string, userName: string, apiKey: string) => {
        return JSON.stringify({host, userName, apiKey});
    }, []);

    return (
        <LoginDialog
            {...props}
            service={koito}
            settings={koitoSettings}
            login={login}
            passwordLabel="API Key"
            hostRequired
        />
    );
}
