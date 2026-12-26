import React, {useMemo} from 'react';
import MediaService from 'types/MediaService';
import ServiceType from 'types/ServiceType';
import TabList, {TabItem} from 'components/TabList';
import MediaServiceSettingsGeneral from './MediaServiceSettingsGeneral';
import MediaServiceCredentials from './MediaServiceCredentials';
import PersonalMediaServerSettings from './PersonalMediaServerSettings';
import MediaServicePins from './MediaServicePins';
import ScrobblingSettings from './ScrobblingSettings';

export interface MediaServiceSettingsProps {
    service: MediaService;
}

export default function MediaServiceSettings({service}: MediaServiceSettingsProps) {
    const tabs: TabItem[] = useMemo(() => {
        const tabs = [
            {
                tab: 'General',
                panel: <MediaServiceSettingsGeneral service={service} enableDisconnect />,
            },
        ];
        switch (service.serviceType) {
            case ServiceType.PublicMedia: {
                const StreamingSettings = service.Components?.StreamingSettings;
                if (StreamingSettings) {
                    tabs.push({
                        tab: 'Streaming',
                        panel: <StreamingSettings service={service} />,
                    });
                }
                const ManageStations = service.Components?.ManageStations;
                if (ManageStations) {
                    tabs.push({
                        tab: 'My Stations',
                        panel: <ManageStations service={service} />,
                    });
                }
                break;
            }
            case ServiceType.PersonalMedia: {
                const ServerSettings =
                    service.Components?.ServerSettings || PersonalMediaServerSettings;
                tabs.push({
                    tab: 'Server',
                    panel: <ServerSettings service={service} />,
                });
                break;
            }
            case ServiceType.DataService: {
                const ServerSettings = service.Components?.ServerSettings;
                if (ServerSettings) {
                    tabs.push({
                        tab: 'Server',
                        panel: <ServerSettings service={service} />,
                    });
                }
                if (service.scrobble) {
                    tabs.push({
                        tab: 'Scrobbling',
                        panel: <ScrobblingSettings service={service} />,
                    });
                }
                const ManagePlaylists = service.Components?.ManagePlaylists;
                if (ManagePlaylists) {
                    tabs.push({
                        tab: 'Playlists',
                        panel: <ManagePlaylists service={service} />,
                    });
                }
                break;
            }
        }
        if (service.createSourceFromPin) {
            tabs.push({
                tab: 'Pins',
                panel: <MediaServicePins service={service} />,
            });
        }
        if (
            service.credentialsRequired &&
            // Show credentials to docker users for sanity checking of server config.
            (!service.credentialsLocked || __target__ === 'docker' || __dev__)
        ) {
            tabs.push({
                tab: 'Credentials',
                panel: <MediaServiceCredentials service={service} />,
            });
        }
        return tabs;
    }, [service]);

    return (
        <TabList
            className={`media-service-settings ${service.id}-settings`}
            items={tabs}
            label={service.name}
        />
    );
}
