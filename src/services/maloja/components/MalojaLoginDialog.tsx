import React, {useCallback} from 'react';
import {showDialog, DialogProps} from 'components/Dialog';
import LoginDialog from 'components/Login/LoginDialog';
import malojaApi from '../malojaApi';
import malojaSettings from '../malojaSettings';
import maloja from '../maloja';

export async function showMalojaLoginDialog(): Promise<string> {
    return showDialog(MalojaLoginDialog);
}

export default function MalojaLoginDialog(props: DialogProps) {
    const login = useCallback(async (host: string, userName: string, apiKey: string) => {
        await malojaApi.test(host, apiKey);
        return JSON.stringify({apiKey});
    }, []);

    return (
        <LoginDialog
            {...props}
            service={maloja}
            settings={malojaSettings}
            login={login}
            passwordLabel="API Key"
            userRequired={false}
            hostRequired
        />
    );
}
