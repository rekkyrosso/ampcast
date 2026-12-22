import ItemType from 'types/ItemType';
import LinearType from 'types/LinearType';
import MediaItem from 'types/MediaItem';
import browser from './browser';
import {getContentType} from './fetch';

const audio = document.createElement('audio');
const video = document.createElement('video');

export const mediaTypes: Record<string, ReadonlyArray<string>> = {
    hls: ['application/x-mpegurl', 'application/vnd.apple.mpegurl'],
    m3u: ['audio/x-scpls', 'audio/x-mpegurl'], // Or `pls`.
    ogg: ['audio/ogg', 'application/ogg'],
};

export function canPlayNativeHls(): boolean {
    // TODO: Chrome browsers now support native HLS playback.
    // However CORS restrictions mean that playback from personal media servers is unreliable.
    // return mediaTypes.hls.some((type) => canPlayType('audio', type));
    return browser.name === 'safari';
}

export function canPlayType(type: 'audio' | 'video', contentType: string): boolean {
    const element = type === 'video' ? video : audio;
    return !!element.canPlayType(contentType).replace('no', '');
}

export function canPlayAudio(src: string): Promise<boolean> {
    return canPlayMedia('audio', src);
}

export function canPlayVideo(src: string): Promise<boolean> {
    return canPlayMedia('video', src);
}

export function canPlayMedia(type: 'audio' | 'video', src: string): Promise<boolean> {
    return new Promise((resolve) => {
        const media = document.createElement(type);
        const resolveAs = (result: boolean) => () => {
            media.removeAttribute('src');
            clearTimeout(timerId);
            resolve(result);
        };
        const resolveFalse = resolveAs(false);
        const resolveTrue = resolveAs(true);
        const timerId = setTimeout(resolveTrue, 1000);
        try {
            media.muted = true;
            media.crossOrigin = 'anonymous';
            media.onerror = resolveFalse;
            media.oncanplay = resolveTrue;
            media.onplaying = resolveTrue;
            media.ontimeupdate = resolveTrue;
            media.setAttribute('src', src);
            media.play().then(undefined, resolveFalse);
        } catch {
            resolveFalse();
        }
    });
}

export function canProxy(): boolean {
    return __target__ === 'docker' || __target__ === 'electron' || __dev__;
}

export function getProxyUrl(type: 'stream' | 'image', url: string): string {
    return canProxy() ? `${location.origin}/${type}?url=${encodeURIComponent(url)}` : url;
}

export function getItemTypeFromSrc(src: string): ItemType {
    const [, type = ''] = src.split(':');
    if (type.includes('artist') || type.includes('user')) {
        return ItemType.Artist;
    } else if (type.includes('playlist')) {
        return ItemType.Playlist;
    } else if (type.includes('album')) {
        return ItemType.Album;
    } else if (type.includes('folder')) {
        return ItemType.Folder;
    } else {
        return ItemType.Media;
    }
}

export function getMediaLabel(itemType: ItemType, serviceId?: string): string {
    switch (itemType) {
        case ItemType.Playlist:
            return 'Playlists';

        case ItemType.Album:
            return 'Albums';

        case ItemType.Artist:
            return 'Artists';

        case ItemType.Folder:
            return 'Folders';

        default: {
            switch (serviceId) {
                case 'ibroadcast':
                case 'lastfm':
                case 'listenbrainz':
                case 'sonosphere':
                case 'plex':
                case 'soundcloud':
                    return 'Tracks';

                case 'youtube':
                    return 'Videos';

                default:
                    return 'Songs';
            }
        }
    }
}

export function getMediaObjectId(object: {src: string}): string {
    const [serviceId, , ...rest] = object.src.split(':');
    if (serviceId === 'emby') {
        return rest[0] || '';
    } else {
        return rest.join(':');
    }
}

export function getServiceId(object: {src: string}): string {
    const [serviceId] = object.src.split(':');
    return serviceId;
}

export async function isHlsMedia(url: string): Promise<boolean> {
    const contentType = await getContentType(url);
    return mediaTypes.hls.includes(contentType);
}

export function isInternetRadioStation(item: MediaItem): boolean {
    return item?.linearType === LinearType.Station && /^https?:/.test(item.src);
}


export function srcToPath(src: string): string {
    const [serviceId, type, ...rest] = src.split(':');
    return `${serviceId}/${type}/${rest.join(':')}`;
}

export function getLibraryIdFromPath(): string | undefined {
    return history.state?.libraryId;
}
