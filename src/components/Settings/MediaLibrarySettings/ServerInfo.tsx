import React, {useId} from 'react';
import MediaService from 'types/MediaService';
import useIsLoggedIn from 'hooks/useIsLoggedIn';
import useServerInfo from './useServerInfo';
import './ServerInfo.scss';

export interface ServerInfoProps {
    service: MediaService;
}

export default function ServerInfo({service}: ServerInfoProps) {
    const id = useId();
    const isLoggedIn = useIsLoggedIn(service);
    const info = useServerInfo(service);

    return (
        <fieldset className="server-info">
            <legend>Server Info</legend>
            {isLoggedIn ? (
                <div className="table-layout">
                    {info ? (
                        Object.keys(info).map((key, index) => (
                            <p key={key}>
                                <label htmlFor={`${id}-${index}`}>{key}:</label>
                                <input
                                    type="text"
                                    id={`${id}-${index}`}
                                    value={info[key]}
                                    readOnly
                                />
                            </p>
                        ))
                    ) : (
                        <p>No information available</p>
                    )}
                </div>
            ) : (
                <p>Not connected</p>
            )}
        </fieldset>
    );
}
