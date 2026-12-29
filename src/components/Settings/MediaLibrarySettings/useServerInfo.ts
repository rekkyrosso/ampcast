import {useEffect, useState} from 'react';
import {defer} from 'rxjs';
import MediaService from 'types/MediaService';
import useIsLoggedIn from 'hooks/useIsLoggedIn';

export default function useServerInfo(service: MediaService) {
    const isLoggedIn = useIsLoggedIn(service);
    const [serverInfo, setServerInfo] = useState<Record<string, string> | undefined>(
        service.getServerInfo ? {} : undefined
    );

    useEffect(() => {
        if (isLoggedIn && service.getServerInfo) {
            const subscription = defer(() => service.getServerInfo!()).subscribe(setServerInfo);
            return () => subscription.unsubscribe();
        }
    }, [service, isLoggedIn]);

    return serverInfo;
}
