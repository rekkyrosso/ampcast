import {useMemo} from 'react';
import BackupFile from 'types/BackupFile';
import {t} from 'services/i18n';
import {audioSettings} from 'services/audio';
import {getListens} from 'services/localdb/listens';
import {getPersonalMediaServices} from 'services/mediaServices';
import {
    getServicesLayoutSettingsKeys,
    getServicesSettingsKeys,
} from 'services/mediaServices/servicesSettings';
import pinStore from 'services/pins/pinStore';
import playlists from 'services/localdb/playlists';
import preferences from 'services/preferences';
import {getBookmarks} from 'services/localdb/bookmarks';
import {getScrobbleSettingsKeys} from 'services/scrobble/scrobbleSettings';
import stationStore from 'services/internetRadio/stationStore';
import themeStore from 'services/theme/themeStore';
import visualizerSettings from 'services/visualizer/visualizerSettings';
import visualizerStore from 'services/visualizer/visualizerStore';

type Backup = BackupFile['backup'];

export interface BackupEntry<K extends keyof Backup> {
    key: K;
    title: string;
    defaultChecked?: boolean;
    data: Backup[K] | undefined;
}

export default function useExportedSettings(): readonly BackupEntry<keyof Backup>[] {
    return useMemo(() => {
        const bookmarks = getBookmarks();
        const pins: Backup['pins'] = pinStore.getPins();
        const favoriteStations: Backup['favoriteStations'] = stationStore.getFavorites();
        const userThemes: Backup['userThemes'] = themeStore.getUserThemes();
        const visualizerFavorites: Backup['visualizerFavorites'] = visualizerStore.getFavorites();
        const listens: Backup['listens'] = getListens().map((listen) => {
            if (!listen.lastfmScrobbledAt || !listen.listenbrainzScrobbledAt) {
                return {
                    ...listen,
                    lastfmScrobbledAt: listen.lastfmScrobbledAt || -1,
                    listenbrainzScrobbledAt: listen.listenbrainzScrobbledAt - 1,
                };
            }
            return listen;
        });

        return [
            {
                key: 'preferences',
                title: 'Preferences',
                defaultChecked: true,
                data: {
                    app: {...preferences},
                    audio: {...audioSettings},
                },
            },
            {
                key: 'services',
                title: 'Services',
                defaultChecked: true,
                data: {localStorage: getServicesLocalStorage()},
            },
            {
                key: 'layout',
                title: 'Layout',
                defaultChecked: true,
                data: {localStorage: getLayoutLocalStorage()},
            },
            {
                key: 'theme',
                title: 'Theme',
                defaultChecked: true,
                data: localStorage.getItem('ampcast/theme/current') || '',
            },
            {
                key: 'userThemes',
                title: `User themes (${userThemes.length})`,
                defaultChecked: true,
                data: userThemes,
            },
            {
                key: 'pins',
                title: `Pins (${pins.length})`,
                defaultChecked: true,
                data: pins,
            },
            {
                key: 'bookmarks',
                title: `Bookmarks (${bookmarks.length.toLocaleString()})`,
                defaultChecked: true,
                data: bookmarks,
            },
            {
                key: 'favoriteStations',
                title: `My stations (${favoriteStations.length})`,
                defaultChecked: true,
                data: favoriteStations,
            },
            {
                key: 'visualizerFavorites',
                title: t(`Visualizer favorites (${visualizerFavorites.length})`),
                defaultChecked: true,
                data: visualizerFavorites,
            },
            {
                key: 'visualizerSettings',
                title: 'Visualizer settings',
                defaultChecked: true,
                data: {...visualizerSettings},
            },
            {
                key: 'playlists',
                title: `Local playlists (${playlists.getLocalPlaylists().length})`,
                defaultChecked: false,
                data: [], // Added when actually exported.
            },
            {
                key: 'listens',
                title: `Playback history (${listens.length.toLocaleString()})`,
                defaultChecked: false,
                data: listens,
            },
        ];
    }, []);
}

function getLayoutLocalStorage(): Record<string, string> {
    const storage: Record<string, string> = {};
    const keys = getServicesLayoutSettingsKeys().map((key) => `ampcast/${key}`);
    for (const key of keys) {
        storage[key] = localStorage[key];
    }
    return storage;
}

function getServicesLocalStorage(): Record<string, string> {
    const storage: Record<string, string> = {};
    const keys = [
        'lookup/preferPersonalMedia',
        'apple/bitrate',
        ...getScrobbleSettingsKeys(),
        ...getServicesSettingsKeys(),
        ...getPersonalMediaServices()
            .map((service) => service.id)
            .map((id) => [`${id}/host`, `${id}/libraries`, `${id}/libraryId`])
            .flat(),
    ].map((key) => `ampcast/${key}`);
    for (const key of keys) {
        storage[key] = localStorage[key];
    }
    return storage;
}
